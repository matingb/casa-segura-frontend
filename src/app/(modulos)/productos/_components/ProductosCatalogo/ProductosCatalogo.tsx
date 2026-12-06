'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Eye, Plus, Copy, Trash2 } from 'lucide-react';
import Card from '../../../../../components/ui/Card/Card';
import Button from '../../../../../components/ui/Button/Button';
import ActionMenu from '../../../../../components/ui/ActionMenu/ActionMenu';
import CeldaProducto from '../../../../../components/ui/Table/CeldaProducto';
import { CeldaPrecioCompacta } from '../../../../../components/ui/Table/CeldaPrecio';
import CeldaMargen from '../../../../../components/ui/Table/CeldaMargen';
import ChipClasificacion from '../../../../../components/ui/Table/ChipClasificacion';
import Badge from '../../../../../components/ui/Badge/Badge';
import Table, { TableColumn } from '../../../../../components/ui/Table/Table';
import FilterBar from '../../../../../components/ui/FilterBar/FilterBar';
import Pagination from '../../../../../components/ui/Pagination/Pagination';
import ConfirmActionModal from '../../../../../components/ui/ConfirmActionModal/ConfirmActionModal';
import { useToast } from '../../../../../context/ToastContext';
import { Producto } from '../../../../../lib/types/Producto';
import { useClasificacion } from '../../../../../lib/hooks/useClasificacion';
import { productoClient } from '../../../../../lib/api/producto.client';
import { useCatalogoPaginado } from '../../../../../lib/hooks/useTableQuery';
import { useCotizacion } from '../../../../../context/CotizacionContext';
import styles from './ProductosCatalogo.module.css';

const SELECT_FILTER_FIELDS = ['marca', 'tipo', 'subtipo', 'estado'] as const;

const FILTER_FIELDS: { key: string; label: string; type?: 'text' | 'select' }[] = [
  { key: 'marca', label: 'Marca' },
  { key: 'tipo', label: 'Categoría' },
  { key: 'subtipo', label: 'Subcategoría' },
  { key: 'estado', label: 'Estado' },
];

export default function ProductosCatalogo({ busquedaInicial }: { busquedaInicial: string }) {
  const router = useRouter();
  const { revision } = useCotizacion();
  const { getSubtipoNombre } = useClasificacion();
  const { showSuccess, showError } = useToast();
  const [aEliminar, setAEliminar] = useState<Producto | null>(null);
  const [eliminando, setEliminando] = useState(false);
  // Se incrementa para recargar el listado después de eliminar.
  const [recargas, setRecargas] = useState(0);
  const {
    items: productos,
    initialLoading,
    refreshing,
    page,
    totalPages,
    setPage,
    search,
    onSearchChange,
    sort,
    onSortChange,
    filters,
    onFilterChange,
    filterOptions,
    filtersLoading,
  } = useCatalogoPaginado(productoClient, SELECT_FILTER_FIELDS, {
    initialSearch: busquedaInicial,
    refreshKey: `${revision}-${recargas}`,
  });

  const confirmarEliminar = async () => {
    if (!aEliminar) return;
    setEliminando(true);
    try {
      await productoClient.eliminar(aEliminar.id);
      showSuccess(`Producto "${aEliminar.nombre}" eliminado.`);
      setAEliminar(null);
      setRecargas((n) => n + 1);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo eliminar el producto.');
    } finally {
      setEliminando(false);
    }
  };

  const columns: TableColumn<Producto>[] = [
    {
      // Ordena por nombre, el dato principal de la celda.
      key: 'nombre',
      header: 'Producto',
      render: (producto) => (
        <CeldaProducto
          nombre={producto.nombre}
          imagenUrl={producto.imagenUrl}
          secundarios={[producto.codigo, producto.marca, producto.modelo]}
        />
      ),
      sortable: true,
    },
    {
      key: 'subtipo',
      header: 'Subcategoría',
      render: (producto) => {
        const nombre = producto.subtipoId ? getSubtipoNombre(producto.subtipoId) : 'Sin subcategoría';
        return <ChipClasificacion texto={nombre} vacio={!producto.subtipoId} />;
      },
      sortable: true,
    },
    {
      key: 'precioBase',
      header: 'Precio base',
      align: 'right',
      render: (producto) => (
        <CeldaPrecioCompacta
          ars={producto.precio?.ars ?? producto.precioBase}
          usd={producto.precio?.usd ?? producto.precioBaseUsd}
        />
      ),
      sortable: true,
    },
    {
      key: 'costoReposicionBase',
      header: 'Costo base',
      align: 'right',
      render: (producto) => (
        <CeldaPrecioCompacta
          ars={producto.costo ? producto.costo.ars : producto.costoReposicionBase}
          usd={producto.costo?.usd}
        />
      ),
      sortable: true,
    },
    {
      key: 'margen',
      header: 'Margen',
      align: 'right',
      render: (producto) => (
        <CeldaMargen
          minimoDecimales={2}
          precioArs={producto.precio?.ars ?? producto.precioBase}
          precioUsd={producto.precio?.usd ?? producto.precioBaseUsd}
          costoArs={producto.costo ? producto.costo.ars : producto.costoReposicionBase}
          costoUsd={producto.costo?.usd}
        />
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (producto) => (
        <Badge variant={producto.activo ? 'success' : 'neutral'}>
          {producto.activo ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
      sortable: true,
      width: '1%',
    },
    {
      key: 'acciones',
      header: '',
      render: (producto) => (
        <ActionMenu
          label={`Acciones de ${producto.nombre}`}
          items={[
            { label: 'Ver detalle', icon: <Eye size={16} />, onSelect: () => router.push(`/productos/${producto.id}`) },
            { label: 'Editar', icon: <Pencil size={16} />, onSelect: () => router.push(`/productos/${producto.id}/editar`) },
            { label: 'Duplicar', icon: <Copy size={16} />, onSelect: () => router.push(`/productos/nuevo?copiar=${producto.id}`) },
            { label: 'Eliminar', icon: <Trash2 size={16} />, variant: 'danger', onSelect: () => setAEliminar(producto) },
          ]}
        />
      ),
      align: 'right',
      width: '1%',
    },
  ];

  return (
    <Card
      title="Catálogo de productos"
      actions={
        <Button variant="primary" onClick={() => router.push('/productos/nuevo')}>
          <Plus size={16} aria-hidden="true" /> Nuevo producto
        </Button>
      }
    >
      <div className={styles.toolbar}>
        <FilterBar
          search={search}
          onSearchChange={onSearchChange}
          searchPlaceholder="Buscar por código o nombre..."
          fields={FILTER_FIELDS}
          filters={filters}
          onFilterChange={onFilterChange}
          filterOptions={filterOptions}
          loading={filtersLoading}
        />
      </div>

      <Table
        columns={columns}
        data={productos}
        getRowKey={(producto) => producto.id}
        emptyMessage={initialLoading ? 'Cargando productos...' : 'No se encontraron productos.'}
        sort={sort}
        onSortChange={onSortChange}
        onRowClick={(producto) => router.push(`/productos/${producto.id}`)}
        stickyHeader
        ajustarAncho
        busy={refreshing}
      />

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} disabled={refreshing} />

      {aEliminar && (
        <ConfirmActionModal
          title="Eliminar producto"
          description={`Se dará de baja "${aEliminar.nombre}" y sus configuraciones de stock. Solo es posible si no tiene stock disponible ni reservado.`}
          confirmLabel="Eliminar producto"
          isConfirming={eliminando}
          onConfirm={confirmarEliminar}
          onClose={() => setAEliminar(null)}
        />
      )}
    </Card>
  );
}
