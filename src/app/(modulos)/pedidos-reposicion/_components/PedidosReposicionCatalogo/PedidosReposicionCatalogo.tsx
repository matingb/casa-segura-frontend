'use client';

import { Eye, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Card from '../../../../../components/ui/Card/Card';
import Button from '../../../../../components/ui/Button/Button';
import IconButton from '../../../../../components/ui/IconButton/IconButton';
import Badge from '../../../../../components/ui/Badge/Badge';
import Table, { TableColumn } from '../../../../../components/ui/Table/Table';
import FilterBar from '../../../../../components/ui/FilterBar/FilterBar';
import Pagination from '../../../../../components/ui/Pagination/Pagination';
import { PedidoReposicion } from '../../../../../lib/types/PedidoReposicion';
import { pedidoReposicionClient } from '../../../../../lib/api/pedido-reposicion.client';
import { useCatalogoPaginado } from '../../../../../lib/hooks/useTableQuery';
import { formatFecha } from '../../../../../lib/utils/formatters';
import styles from './PedidosReposicionCatalogo.module.css';

const SELECT_FILTER_FIELDS = ['sucursal', 'estado'] as const;

const FILTER_FIELDS: { key: string; label: string; type?: 'text' | 'select' }[] = [
  { key: 'sucursal', label: 'Sucursal' },
  { key: 'estado', label: 'Estado' },
  { key: 'usuario', label: 'Usuario', type: 'text' },
];

function getEstadoVariant(estado: string): 'success' | 'warning' | 'danger' | 'neutral' {
  const lower = estado.toLowerCase();
  if (lower === 'pendiente' || lower === 'parcial') return 'warning';
  if (lower === 'completado' || lower === 'recibido') return 'success';
  if (lower === 'cancelado') return 'danger';
  return 'neutral';
}

function renderProductosResumen(p: PedidoReposicion) {
  const count = p.items?.length ?? 0;
  if (count > 1) {
    return (
      <span title={p.productoNombre}>
        {count} productos ({p.items![0].productoNombre} y {count - 1} más)
      </span>
    );
  }
  return (
    <span>
      {p.productoCodigo ? `[${p.productoCodigo}] ` : ''}{p.productoNombre || '—'}
    </span>
  );
}

export default function PedidosReposicionCatalogo() {
  const router = useRouter();
  const {
    items: pedidos,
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
  } = useCatalogoPaginado(pedidoReposicionClient, SELECT_FILTER_FIELDS, {
    searchField: 'producto',
  });

  const columns: TableColumn<PedidoReposicion>[] = [
    { key: 'fecha', header: 'Fecha', render: (p) => formatFecha(p.fecha), sortable: true },
    {
      key: 'producto',
      header: 'Productos',
      render: renderProductosResumen,
      sortable: true,
    },
    { key: 'sucursal', header: 'Sucursal', render: (p) => p.sucursalNombre || '—', sortable: true },
    { key: 'cantidad', header: 'Unidades', render: (p) => p.cantidad, sortable: true, align: 'right', width: '1%' },
    {
      key: 'estado',
      header: 'Estado',
      render: (p) => <Badge variant={getEstadoVariant(p.estado)}>{p.estado}</Badge>,
      sortable: true,
    },
    {
      key: 'compras',
      header: 'Compras',
      render: (p) => p.comprasCount ?? 0,
      align: 'right',
      width: '1%',
    },
    { key: 'usuario', header: 'Usuario', render: (p) => p.usuarioNombre || '—', sortable: true },
    {
      key: 'acciones',
      header: '',
      render: (p) => (
        <IconButton
          icon={<Eye size={16} />}
          label="Ver detalle"
          onClick={(e) => {
            e.stopPropagation();
            router.push(`/pedidos-reposicion/${p.id}`);
          }}
        />
      ),
      align: 'right',
      width: '1%',
    },
  ];

  return (
    <Card
      title="Pedidos de reposición"
      actions={
        <Button variant="primary" onClick={() => router.push('/pedidos-reposicion/nuevo')}>
          <Plus size={16} aria-hidden="true" /> Nuevo pedido
        </Button>
      }
    >
      <div className={styles.toolbar}>
        <FilterBar
          search={search}
          onSearchChange={onSearchChange}
          searchPlaceholder="Buscar por producto..."
          fields={FILTER_FIELDS}
          filters={filters}
          onFilterChange={onFilterChange}
          filterOptions={filterOptions}
          loading={filtersLoading}
        />
      </div>

      <Table
        columns={columns}
        data={pedidos}
        getRowKey={(p) => p.id}
        emptyMessage={initialLoading ? 'Cargando pedidos...' : 'No se encontraron pedidos de reposición.'}
        sort={sort}
        onSortChange={onSortChange}
        onRowClick={(p) => router.push(`/pedidos-reposicion/${p.id}`)}
        busy={refreshing}
      />

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} disabled={refreshing} />
    </Card>
  );
}
