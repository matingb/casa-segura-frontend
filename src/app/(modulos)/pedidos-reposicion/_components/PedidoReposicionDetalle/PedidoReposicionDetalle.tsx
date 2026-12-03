'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCart } from 'lucide-react';
import Card from '../../../../../components/ui/Card/Card';
import Button from '../../../../../components/ui/Button/Button';
import Badge from '../../../../../components/ui/Badge/Badge';
import Table, { TableColumn } from '../../../../../components/ui/Table/Table';
import {
  PedidoReposicionCompraVinculada,
  PedidoReposicionDetalle as PedidoDetalleType,
  PedidoReposicionItem,
} from '../../../../../lib/types/PedidoReposicion';
import { pedidoReposicionClient } from '../../../../../lib/api/pedido-reposicion.client';
import { formatFecha, formatMonto } from '../../../../../lib/utils/formatters';
import { useSucursales } from '../../../../../context/SucursalContext';
import { etiquetaStock } from '../../../operaciones/_lib/estados';
import styles from './PedidoReposicionDetalle.module.css';

interface PedidoReposicionDetalleProps {
  pedidoId: string;
}

function getEstadoVariant(estado: string): 'success' | 'warning' | 'danger' | 'neutral' {
  const lower = estado.toLowerCase();
  if (lower === 'pendiente' || lower === 'parcial') return 'warning';
  if (lower === 'completado' || lower === 'recibido') return 'success';
  if (lower === 'cancelado') return 'danger';
  return 'neutral';
}

export default function PedidoReposicionDetalle({ pedidoId }: PedidoReposicionDetalleProps) {
  const router = useRouter();
  const { sucursales } = useSucursales();
  const [pedido, setPedido] = useState<PedidoDetalleType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const cargarPedido = useCallback(async () => {
    if (!pedidoId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await pedidoReposicionClient.obtenerPorId(pedidoId);
      setPedido(data);
      if (data) {
        const pendientes = data.items
          .filter((item) => (item.cantidadPendiente ?? item.cantidad) > 0)
          .map((item) => item.productoSucursalId);
        setSelectedIds(pendientes);
      } else {
        setSelectedIds([]);
      }
    } catch (err) {
      setPedido(null);
      setSelectedIds([]);
      setError(err instanceof Error ? err.message : 'No se pudo cargar el pedido de reposición.');
    } finally {
      setIsLoading(false);
    }
  }, [pedidoId]);

  useEffect(() => {
    void cargarPedido();
  }, [cargarPedido]);

  const itemsPendientes = useMemo(
    () => (pedido?.items ?? []).filter((item) => (item.cantidadPendiente ?? item.cantidad) > 0),
    [pedido]
  );

  const todosPendientesSeleccionados =
    itemsPendientes.length > 0 &&
    itemsPendientes.every((item) => selectedIds.includes(item.productoSucursalId));

  const toggleItem = (productoSucursalId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productoSucursalId)
        ? prev.filter((id) => id !== productoSucursalId)
        : [...prev, productoSucursalId]
    );
  };

  const toggleTodos = () => {
    if (todosPendientesSeleccionados) {
      setSelectedIds([]);
    } else {
      setSelectedIds(itemsPendientes.map((item) => item.productoSucursalId));
    }
  };

  const handleGenerarCompra = () => {
    if (!pedido || selectedIds.length === 0) return;
    const params = new URLSearchParams({
      pedidoId: pedido.id,
      items: selectedIds.join(','),
    });
    router.push(`/operaciones/nuevo/compra?${params.toString()}`);
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <p className={styles.loadingText}>Cargando detalle del pedido...</p>
      </div>
    );
  }

  if (error || !pedido) {
    return (
      <div className={styles.page}>
        <button
          type="button"
          className={styles.backLink}
          onClick={() => router.push('/pedidos-reposicion')}
        >
          ← Volver a pedidos de reposición
        </button>
        <div className={styles.errorBanner} role="alert">
          <span>{error ?? 'Pedido de reposición no encontrado.'}</span>
          {error && (
            <Button variant="secondary" onClick={() => void cargarPedido()}>
              Reintentar
            </Button>
          )}
        </div>
      </div>
    );
  }

  const puedeGenerarCompra =
    pedido.estado.toLowerCase() !== 'cancelado' &&
    itemsPendientes.length > 0 &&
    selectedIds.length > 0;

  const itemColumns: TableColumn<PedidoReposicionItem>[] = [
    {
      key: 'seleccion',
      header: '',
      render: (item) => {
        const pendiente = item.cantidadPendiente ?? item.cantidad;
        return (
          <input
            type="checkbox"
            aria-label={`Seleccionar ${item.productoNombre}`}
            checked={selectedIds.includes(item.productoSucursalId)}
            disabled={pendiente <= 0}
            onChange={() => toggleItem(item.productoSucursalId)}
          />
        );
      },
      width: '1%',
    },
    {
      key: 'producto',
      header: 'Producto',
      render: (item) => (
        <div className={styles.productoCell}>
          <span className={styles.productoNombre}>{item.productoNombre}</span>
          <span className={styles.productoSubtext}>
            {item.productoCodigo}
            {item.productoMarca ? ` · ${item.productoMarca}` : ''}
            {item.productoModelo ? ` (${item.productoModelo})` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'cantidad',
      header: 'Solicitada',
      render: (item) => item.cantidad,
      align: 'right',
      width: '1%',
    },
    {
      key: 'cantidadComprada',
      header: 'Recibida',
      render: (item) => item.cantidadComprada ?? 0,
      align: 'right',
      width: '1%',
    },
    {
      key: 'cantidadPendiente',
      header: 'Pendiente',
      render: (item) => (
        <strong className={(item.cantidadPendiente ?? 0) > 0 ? styles.pendiente : styles.completo}>
          {item.cantidadPendiente ?? 0}
        </strong>
      ),
      align: 'right',
      width: '1%',
    },
    {
      key: 'stockActual',
      header: 'Stock actual',
      render: (item) => item.cantidadDisponible ?? '—',
      align: 'right',
      width: '1%',
    },
  ];

  const compraColumns: TableColumn<PedidoReposicionCompraVinculada>[] = [
    {
      key: 'fecha',
      header: 'Fecha',
      render: (c) => formatFecha(c.fecha),
    },
    {
      key: 'proveedor',
      header: 'Proveedor',
      render: (c) => c.proveedorNombre,
    },
    {
      key: 'comprobante',
      header: 'Remito / Factura',
      render: (c) => c.numeroRemito || c.numeroFactura || '—',
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (c) =>
        c.cancelledAt ? (
          <Badge variant="danger">Cancelada</Badge>
        ) : (
          <Badge variant="neutral">{c.estadoFinanciero || 'Registrada'}</Badge>
        ),
    },
    {
      key: 'total',
      header: 'Total',
      render: (c) => (c.totalArs !== undefined ? formatMonto(c.totalArs) : '—'),
      align: 'right',
      width: '1%',
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <button
            type="button"
            className={styles.backLink}
            onClick={() => router.push('/pedidos-reposicion')}
          >
            ← Volver a pedidos de reposición
          </button>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Pedido #{pedido.id.slice(0, 8)}</h1>
            <Badge variant={getEstadoVariant(pedido.estado)}>{pedido.estado}</Badge>
          </div>
        </div>

        <div className={styles.actions}>
          {itemsPendientes.length > 0 && ['pendiente', 'parcial'].includes(pedido.estado)
            && sucursales.some((sucursal) => sucursal.activo && sucursal.id !== pedido.sucursalId) && (
            <Button type="button" variant="secondary"
              onClick={() => router.push(`/operaciones/nuevo/traslado?pedidoId=${encodeURIComponent(pedido.id)}`)}>
              Generar traslado
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            disabled={!puedeGenerarCompra}
            onClick={handleGenerarCompra}
          >
            <ShoppingCart size={16} aria-hidden="true" />
            Generar compra ({selectedIds.length})
          </Button>
        </div>
      </div>

      <div className={styles.summaryRow}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Sucursal</span>
          <span className={styles.summaryValue}>{pedido.sucursalNombre}</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Fecha</span>
          <span className={styles.summaryValue}>{formatFecha(pedido.fecha)}</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Solicitante</span>
          <span className={styles.summaryValue}>{pedido.usuarioNombre}</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Compras vinculadas</span>
          <span className={styles.summaryValue}>{pedido.compras.filter((c) => !c.cancelledAt).length}</span>
        </div>
      </div>

      <Card title="Productos del pedido">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          <p className={styles.helperText} style={{ margin: 0 }}>
            Seleccioná uno o más productos pendientes para generar una operación de compra.
          </p>
          {itemsPendientes.length > 0 && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.875rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                aria-label="Seleccionar todos los productos pendientes"
                checked={todosPendientesSeleccionados}
                onChange={toggleTodos}
              />
              Seleccionar todos ({itemsPendientes.length})
            </label>
          )}
        </div>
        <Table
          columns={itemColumns}
          data={pedido.items}
          getRowKey={(item) => item.id}
          emptyMessage="Este pedido no tiene productos registrados."
        />
      </Card>

      <Card title="Compras vinculadas">
        <Table
          columns={compraColumns}
          data={pedido.compras}
          getRowKey={(c) => c.id}
          onRowClick={(c) => router.push(`/operaciones/${c.id}`)}
          emptyMessage="Todavía no se registraron recepciones para este pedido."
        />
      </Card>
      {Boolean(pedido.traslados?.length) && (
        <Card title="Traslados vinculados">
          <Table data={pedido.traslados ?? []} getRowKey={(traslado) => traslado.id}
            columns={[
              { key: 'numero', header: 'Número', render: (traslado) => traslado.numero },
              { key: 'origen', header: 'Sucursal de origen', render: (traslado) => traslado.origen },
              { key: 'etapa', header: 'Estado', render: (traslado) => traslado.cancelado ? 'Cancelado' : etiquetaStock('Traslado', undefined, traslado.etapa) },
            ]}
            onRowClick={(traslado) => router.push(`/operaciones/${traslado.id}`)} />
        </Card>
      )}
    </div>
  );
}
