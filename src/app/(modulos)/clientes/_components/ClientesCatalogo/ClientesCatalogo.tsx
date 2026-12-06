'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Eye, Plus, Phone, Mail } from 'lucide-react';
import Card from '../../../../../components/ui/Card/Card';
import Button from '../../../../../components/ui/Button/Button';
import ActionMenu from '../../../../../components/ui/ActionMenu/ActionMenu';
import CeldaTexto from '../../../../../components/ui/Table/CeldaTexto';
import TextoRecortado from '../../../../../components/ui/TextoRecortado/TextoRecortado';
import Badge from '../../../../../components/ui/Badge/Badge';
import Table, { TableColumn } from '../../../../../components/ui/Table/Table';
import FilterBar, { FilterField } from '../../../../../components/ui/FilterBar/FilterBar';
import Pagination from '../../../../../components/ui/Pagination/Pagination';
import { Cliente, tipoClienteLabel } from '../../../../../lib/types/Cliente';
import { Region } from '../../../../../lib/types/Region';
import { clienteClient } from '../../../../../lib/api/cliente.client';
import { regionClient } from '../../../../../lib/api/region.client';
import { useCatalogoPaginado } from '../../../../../lib/hooks/useTableQuery';
import { formatPorcentaje } from '../../../../../lib/utils/formatters';
import styles from './ClientesCatalogo.module.css';

const BASE_FILTER_FIELDS: FilterField[] = [
  { key: 'region', label: 'Región' },
  { key: 'sucursal', label: 'Sucursal' },
  { key: 'provincia', label: 'Provincia' },
  { key: 'estado', label: 'Estado' },
];
const SELECT_FILTER_FIELDS = BASE_FILTER_FIELDS.map(({ key }) => key);

export default function ClientesCatalogo() {
  const router = useRouter();
  const {
    items: clientes,
    initialLoading,
    refreshing,
    error,
    page,
    totalPages,
    setPage,
    search,
    onSearchChange,
    sort,
    onSortChange,
    filters,
    setFilters,
    onFilterChange,
    filterOptions,
    filtersLoading,
  } = useCatalogoPaginado(clienteClient, SELECT_FILTER_FIELDS);

  const [regiones, setRegiones] = useState<Region[]>([]);
  const [cargandoRegiones, setCargandoRegiones] = useState(true);
  const regionesRequest = useRef(0);

  useEffect(() => {
    let activo = true;
    const cargarRegiones = (silencioso = false) => {
      const version = ++regionesRequest.current;
      if (!silencioso) setCargandoRegiones(true);
      regionClient
        .obtenerTodas()
        .then((lista) => {
          if (activo && version === regionesRequest.current) setRegiones(lista);
        })
        .catch(() => {
          // Si falla la carga de regiones, el filtro de sucursales mantiene las opciones generales.
        })
        .finally(() => {
          if (activo && version === regionesRequest.current) setCargandoRegiones(false);
        });
    };

    cargarRegiones(false);
    const recargarPorAlcance = () => cargarRegiones(true);
    window.addEventListener('alcance-pdv-revocado', recargarPorAlcance);
    return () => {
      activo = false;
      window.removeEventListener('alcance-pdv-revocado', recargarPorAlcance);
    };
  }, []);

  const regionSeleccionadaNombre = filters.region ?? '';
  const regionSeleccionada = useMemo(
    () => (regionSeleccionadaNombre ? regiones.find((r) => r.nombre === regionSeleccionadaNombre) ?? null : null),
    [regiones, regionSeleccionadaNombre]
  );

  useEffect(() => {
    if (cargandoRegiones || !regionSeleccionadaNombre) return;
    if (!regionSeleccionada) {
      setFilters((prev) => ({ ...prev, region: '', sucursal: '' }));
      setPage(1);
      return;
    }
    const sucursalesRegion = regionSeleccionada.sucursales;
    if (sucursalesRegion.length === 1) {
      const unica = sucursalesRegion[0].nombre;
      if (filters.sucursal !== unica) {
        setFilters((prev) => ({ ...prev, sucursal: unica }));
        setPage(1);
      }
      return;
    }
    if (filters.sucursal && !sucursalesRegion.some((s) => s.nombre === filters.sucursal)) {
      setFilters((prev) => ({ ...prev, sucursal: '' }));
      setPage(1);
    }
  }, [cargandoRegiones, regionSeleccionadaNombre, regionSeleccionada, filters.sucursal, setFilters, setPage]);

  const handleFilterChange = useCallback(
    (columnKey: string, value: string) => {
      if (columnKey === 'region') {
        const region = value ? regiones.find((r) => r.nombre === value) : undefined;
        const sucursalPorDefecto = region && region.sucursales.length === 1 ? region.sucursales[0].nombre : '';
        setFilters((prev) => ({
          ...prev,
          region: value,
          sucursal: sucursalPorDefecto,
        }));
        setPage(1);
        return;
      }
      onFilterChange(columnKey, value);
    },
    [regiones, setFilters, setPage, onFilterChange]
  );

  const filterFields = useMemo<FilterField[]>(() => {
    if (!regionSeleccionada) return BASE_FILTER_FIELDS;
    const sucursalesRegion = regionSeleccionada.sucursales;
    return BASE_FILTER_FIELDS.map((field) => {
      if (field.key !== 'sucursal') return field;
      return {
        ...field,
        options: sucursalesRegion.map((s) => ({ value: s.nombre, label: s.nombre })),
        required: sucursalesRegion.length === 1,
        placeholder: sucursalesRegion.length === 0 ? 'Sin sucursales' : undefined,
      };
    });
  }, [regionSeleccionada]);

  // Cliente | Datos fiscales | Contacto | Sucursales | Estado | Acciones, con el
  // mismo criterio que Productos: agrupar datos en pocas columnas.
  const columns: TableColumn<Cliente>[] = [
    {
      key: 'nombre',
      header: 'Cliente',
      render: (cliente) => {
        const ubicacion = [cliente.localidad, cliente.provincia].filter(Boolean).join(', ');
        const descuento = cliente.descuentoPorcentaje ? (
          <span className={styles.descuento}>Descuento: {formatPorcentaje(cliente.descuentoPorcentaje)}</span>
        ) : null;
        return (
          <div className={styles.cliente}>
            <CeldaTexto
              principal={cliente.nombre}
              secundarias={[cliente.razonSocial, ubicacion, descuento]}
              lineasPrincipal={2}
              lineasSecundarias={1}
            />
          </div>
        );
      },
      sortable: true,
    },
    {
      // Ordena por tipo, el dato principal de la celda.
      key: 'tipoCliente',
      header: 'Datos fiscales',
      render: (cliente) => {
        const tipo = cliente.tipoCliente ? tipoClienteLabel(cliente.tipoCliente) : '';
        const documento = cliente.nroDocumento
          ? `${cliente.tipoDocumento ? `${cliente.tipoDocumento} ` : ''}${cliente.nroDocumento}`
          : '';
        const detalle = [documento, cliente.condicionIva].filter(Boolean).join(' · ');
        if (!tipo && !detalle) return '—';
        return tipo ? (
          <CeldaTexto principal={tipo} secundarias={[detalle]} lineasSecundarias={2} />
        ) : (
          <CeldaTexto principal={detalle} lineasPrincipal={2} />
        );
      },
      sortable: true,
    },
    {
      // Ordena por teléfono, como la columna anterior.
      key: 'telefono',
      header: 'Contacto',
      render: (cliente) => {
        if (!cliente.telefono && !cliente.email) return '—';
        return (
          <div className={styles.contacto}>
            {cliente.telefono && (
              <span className={styles.contactoLinea}>
                <Phone size={14} aria-hidden="true" className={styles.contactoIcono} />
                <TextoRecortado>{cliente.telefono}</TextoRecortado>
              </span>
            )}
            {cliente.email && (
              <span className={styles.contactoLinea}>
                <Mail size={14} aria-hidden="true" className={styles.contactoIcono} />
                <TextoRecortado>{cliente.email}</TextoRecortado>
              </span>
            )}
          </div>
        );
      },
      sortable: true,
    },
    {
      key: 'sucursales',
      header: 'Sucursales',
      render: (cliente) => {
        if (cliente.sucursales.length === 0) return '—';
        const todas = cliente.sucursales.map((s) => s.nombre).join(', ');
        const visibles = cliente.sucursales.slice(0, 2).map((s) => s.nombre).join(', ');
        const resto = cliente.sucursales.length - 2;
        // Las dos primeras en una línea y un "+N" con el resto; el tooltip muestra todas.
        return (
          <span className={styles.sucursales} title={todas}>
            <TextoRecortado title={todas} cortarEnCualquierLetra>{visibles}</TextoRecortado>
            {resto > 0 && <Badge variant="neutral">+{resto}</Badge>}
          </span>
        );
      },
      sortable: true,
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (cliente) => (
        <Badge variant={cliente.activo ? 'success' : 'neutral'}>
          {cliente.activo ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
      sortable: true,
      width: '1%',
    },
    {
      key: 'acciones',
      header: '',
      render: (cliente) => (
        <ActionMenu
          label={`Acciones de ${cliente.nombre}`}
          items={[
            { label: 'Ver detalle', icon: <Eye size={16} />, onSelect: () => router.push(`/clientes/${cliente.id}`) },
            { label: 'Editar', icon: <Pencil size={16} />, onSelect: () => router.push(`/clientes/${cliente.id}/editar`) },
          ]}
        />
      ),
      align: 'right',
      width: '1%',
    },
  ];

  return (
    <Card
      title="Catálogo de clientes"
      actions={
        <Button variant="primary" onClick={() => router.push('/clientes/nuevo')}>
          <Plus size={16} aria-hidden="true" /> Nuevo cliente
        </Button>
      }
    >
      <div className={styles.toolbar}>
        <FilterBar
          search={search}
          onSearchChange={onSearchChange}
          searchPlaceholder="Buscar por nombre, razón social, documento, email..."
          fields={filterFields}
          filters={filters}
          onFilterChange={handleFilterChange}
          filterOptions={filterOptions}
          loading={filtersLoading || (Boolean(regionSeleccionadaNombre) && cargandoRegiones)}
        />
      </div>

      {error && <p role="alert">{error}</p>}

      <Table
        columns={columns}
        data={clientes}
        getRowKey={(cliente) => cliente.id}
        emptyMessage={initialLoading ? 'Cargando clientes...' : 'No se encontraron clientes.'}
        sort={sort}
        onSortChange={onSortChange}
        onRowClick={(cliente) => router.push(`/clientes/${cliente.id}`)}
        stickyHeader
        ajustarAncho
        busy={refreshing}
      />

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} disabled={refreshing} />
    </Card>
  );
}
