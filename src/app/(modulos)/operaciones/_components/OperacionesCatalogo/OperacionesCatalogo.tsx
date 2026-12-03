'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeftRight, BadgeDollarSign, Building2, CircleDot, Eye, Plus, ShoppingCart, Truck } from 'lucide-react';
import Card from '../../../../../components/ui/Card/Card';
import Button from '../../../../../components/ui/Button/Button';
import IconButton from '../../../../../components/ui/IconButton/IconButton';
import Badge from '../../../../../components/ui/Badge/Badge';
import Table, { TableColumn } from '../../../../../components/ui/Table/Table';
import FilterBar, { FilterField } from '../../../../../components/ui/FilterBar/FilterBar';
import Combobox from '../../../../../components/ui/Combobox/Combobox';
import Pagination from '../../../../../components/ui/Pagination/Pagination';
import { Operacion } from '../../../../../lib/types/Operacion';
import { useOperacionesFiltrado } from '../../_hooks/useOperacionesFiltrado';
import { formatFecha, formatMonto } from '../../../../../lib/utils/formatters';
import { etiquetaStock } from '../../_lib/estados';
import NuevaOperacionModal from '../NuevaOperacionModal/NuevaOperacionModal';
import styles from './OperacionesCatalogo.module.css';

const TIPO_ICON_CONFIG = {
  compra: { Icon: ShoppingCart, className: styles.tipoCompra },
  venta: { Icon: BadgeDollarSign, className: styles.tipoVenta },
  traslado: { Icon: Truck, className: styles.tipoTraslado },
  movimiento: { Icon: ArrowLeftRight, className: styles.tipoMovimiento },
} as const;

function renderTipoIcon(tipoNombre: string) {
  const label = tipoNombre || 'Sin tipo';
  const config = TIPO_ICON_CONFIG[label.toLowerCase() as keyof typeof TIPO_ICON_CONFIG];
  const Icon = config?.Icon ?? CircleDot;

  return (
    <span
      className={`${styles.tipoIcon} ${config?.className ?? styles.tipoDefault}`}
      title={label}
      aria-label={label}
      role="img"
    >
      <Icon size={16} aria-hidden="true" />
    </span>
  );
}

function estadoFinancieroLabel(estado: Operacion['estadoFinanciero'], tipo: string): string {
  const esCompra = tipo === 'Compra';
  if (estado === 'PENDIENTE') return esCompra ? 'Pendiente de pago' : 'Pendiente de cobro';
  if (estado === 'PARCIAL') return esCompra ? 'Pago parcial' : 'Cobro parcial';
  if (estado === 'SALDADA') return esCompra ? 'Pagada' : 'Cobrada';
  if (estado === 'SOBREPAGADA') return esCompra ? 'Sobrepagada' : 'Sobrecobrada';
  return '—';
}

function estadoFinancieroVariant(estado: Operacion['estadoFinanciero']): 'success' | 'danger' | 'warning' | 'neutral' {
  if (estado === 'SALDADA') return 'success';
  if (estado === 'SOBREPAGADA') return 'danger';
  if (estado === 'PENDIENTE' || estado === 'PARCIAL') return 'warning';
  return 'neutral';
}

function estadoStockVariant(estado: Operacion['estadoStock']): 'success' | 'warning' | 'neutral' {
  if (estado === 'COMPLETO') return 'success';
  if (estado === 'PENDIENTE' || estado === 'PARCIAL') return 'warning';
  return 'neutral';
}

export default function OperacionesCatalogo() {
  const router = useRouter();
  const [showNuevaOperacion, setShowNuevaOperacion] = useState(false);
  const {
    operaciones,
    initialLoading,
    refreshing,
    page,
    totalPages,
    setPage,
    tipoOptions,
    sort,
    onSortChange,
    search,
    onSearchChange,
    filters,
    onFilterChange,
    filterOptions,
    filtersLoading,
  } = useOperacionesFiltrado();

  const filterFields: FilterField[] = [
    { key: 'tipo', label: 'Tipo', options: tipoOptions },
    {
      key: 'estado_financiero',
      label: 'Estado financiero',
      options: [
        { value: 'PENDIENTE', label: 'Pendiente' },
        { value: 'PARCIAL', label: 'Parcial' },
        { value: 'SALDADA', label: 'Saldada' },
        { value: 'SOBREPAGADA', label: 'Sobrepagada' },
      ],
    },
    {
      key: 'estado_stock',
      label: 'Estado de stock',
      options: [
        { value: 'PENDIENTE', label: 'Pendiente' },
        { value: 'PARCIAL', label: 'Parcial' },
        { value: 'COMPLETO', label: 'Completo' },
      ],
    },
    { key: 'estado', label: 'Estado', options: [
      { value: 'activas', label: 'Activas' },
      { value: 'canceladas', label: 'Canceladas' },
      { value: 'todas', label: 'Todas' },
      { value: 'presupuestos', label: 'Presupuestos' },
    ] },
  ];

  const columns: TableColumn<Operacion>[] = [
    {
      key: 'numero',
      header: 'Número',
      render: (op) => <span>{op.numero ?? op.id.slice(0, 8)}{op.operacionConvertidaId && <Badge variant="success">Convertido</Badge>}</span>,
    },
    {
      key: 'tipo',
      header: 'Tipo',
      render: (op) => (
        <div className={styles.tipoCell}>
          {renderTipoIcon(op.tipoNombre)}
          {op.cancelledAt && <Badge variant="danger">Cancelada</Badge>}
        </div>
      ),
      sortable: true,
      width: '1%',
    },
    {
      key: 'fecha',
      header: 'Fecha',
      render: (op) => <span className={styles.fechaCell}>{formatFecha(op.fecha)}</span>,
      sortable: true,
    },
    {
      key: 'sucursal',
      header: 'Sucursal',
      render: (op) => op.sucursalNombre || '—',
      sortable: true,
    },
    {
      key: 'estadoFinanciero',
      header: 'Estado financiero',
      render: (op) => op.estadoFinanciero ? (
        <Badge variant={estadoFinancieroVariant(op.estadoFinanciero)}>
          {estadoFinancieroLabel(op.estadoFinanciero, op.tipoNombre)}
        </Badge>
      ) : '—',
    },
    {
      key: 'estadoStock',
      header: 'Estado de stock',
      render: (op) => op.estadoStock ? (
        <Badge variant={estadoStockVariant(op.estadoStock)}>{etiquetaStock(op.tipoNombre, op.estadoStock, op.trasladoEtapa)}</Badge>
      ) : '—',
    },
    {
      key: 'usuario',
      header: 'Usuario',
      render: (op) => <span className={styles.usuarioCell}>{op.usuarioNombre || '—'}</span>,
      sortable: true,
    },
    {
      key: 'monto',
      header: 'Monto',
      render: (op) => (
        <span className={`${styles.montoCell} ${op.monto < 0 ? styles.montoNegativo : styles.montoPositivo}`}>
          {formatMonto(op.monto)}
        </span>
      ),
      sortable: true,
      align: 'right',
      width: '1%',
    },
    {
      key: 'acciones',
      header: '',
      render: (op) => (
        <div className={styles.rowActions}>
          <IconButton
            icon={<Eye size={16} />}
            label="Ver detalle"
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/operaciones/${op.id}`);
            }}
          />
        </div>
      ),
      align: 'right',
      width: '1%',
    },
  ];


  return (
    <div className={styles.wrapper}>

      <Card
        title="Historial de operaciones"
        actions={
          <Button variant="primary" onClick={() => setShowNuevaOperacion(true)}>
            <Plus size={16} aria-hidden="true" /> Nueva operación
          </Button>
        }
      >
        <div className={styles.toolbar}>
          <FilterBar
            search={search}
            onSearchChange={onSearchChange}
            searchPlaceholder="Buscar por número o usuario…"
            fields={filterFields}
            filters={filters}
            onFilterChange={onFilterChange}
            filterOptions={filterOptions}
            loading={filtersLoading}
          >
            <div className={styles.sucursalFilter}>
              <Combobox
                icon={<Building2 size={15} />}
                options={[
                  { value: '', label: 'Todas las sucursales' },
                  ...(filterOptions.sucursal ?? []),
                ]}
                value={filters.sucursal ?? ''}
                onChange={(value) => onFilterChange('sucursal', value)}
                placeholder="Sucursal"
                loading={filtersLoading}
              />
            </div>
          </FilterBar>
        </div>

        <Table
          columns={columns}
          data={operaciones}
          getRowKey={(op) => op.id}
          emptyMessage={initialLoading ? 'Cargando operaciones...' : 'No se encontraron operaciones con los filtros aplicados.'}
          sort={sort}
          onSortChange={onSortChange}
          onRowClick={(op) => router.push(`/operaciones/${op.id}`)}
          stickyHeader
          busy={refreshing}
        />

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} disabled={refreshing} />
      </Card>

      {showNuevaOperacion && (
        <NuevaOperacionModal onClose={() => setShowNuevaOperacion(false)} />
      )}
    </div>
  );
}
