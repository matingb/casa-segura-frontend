'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import Card from '../../../../../components/ui/Card/Card';
import Button from '../../../../../components/ui/Button/Button';
import Badge from '../../../../../components/ui/Badge/Badge';
import Table, { TableColumn } from '../../../../../components/ui/Table/Table';
import { useToast } from '../../../../../context/ToastContext';
import {
  BucketEtapaPedido,
  CantidadLineaInput,
  ContextoActivoReposicion,
  ContextoUsuarioReposicion,
  ModoContextoReposicion,
  NivelUrgencia,
  PedidoReposicionActualizarInput,
  PedidoReposicionCompraVinculada,
  PedidoReposicionCrearInput,
  PedidoReposicionDetalle as PedidoDetalleType,
  PedidoReposicionItem,
  RemitoReposicion,
} from '../../../../../lib/types/PedidoReposicion';
import { pedidoReposicionClient } from '../../../../../lib/api/pedido-reposicion.client';
import { formatFecha, formatMonto } from '../../../../../lib/utils/formatters';
import { etiquetaStock } from '../../../operaciones/_lib/estados';
import {
  ETIQUETA_ESTADO_COMPRAS,
  ETIQUETA_ESTADO_LOGISTICO,
  ETIQUETA_URGENCIA,
  leerContextoReposicionSesion,
  obtenerBucketsActivosPedido,
  resolverContextoActivoValido,
} from '../../_lib/logicaReposicion';
import CantidadLineasModal, {
  type ModoCantidadLineas,
} from '../CantidadLineasModal/CantidadLineasModal';
import PedidoModal from '../PedidoModal/PedidoModal';
import styles from './PedidoReposicionDetalle.module.css';

interface PedidoReposicionDetalleProps {
  pedidoId: string;
  modoInicial?: ModoContextoReposicion;
  contextoSucursalInicial?: string;
}

function claseUrgencia(urgencia: NivelUrgencia): string {
  switch (urgencia) {
    case 'critica':
      return styles.urgCritica;
    case 'alta':
      return styles.urgAlta;
    case 'media':
      return styles.urgMedia;
    case 'baja':
      return styles.urgBaja;
  }
}

function claseBucket(bucket: BucketEtapaPedido): string {
  switch (bucket) {
    case 'sin_stock':
      return styles.bucketSinStock;
    case 'asignado_sin_enviar':
      return styles.bucketSinEnviar;
    case 'enviado':
      return styles.bucketEnviado;
    case 'recibido':
      return styles.bucketRecibido;
  }
}

function varianteRecepcionCompra(
  estadoStock?: 'PENDIENTE' | 'PARCIAL' | 'COMPLETO'
): 'warning' | 'success' | 'neutral' {
  if (estadoStock === 'COMPLETO') return 'success';
  if (estadoStock === 'PARCIAL' || estadoStock === 'PENDIENTE') return 'warning';
  return 'neutral';
}

export default function PedidoReposicionDetalle({
  pedidoId,
  modoInicial,
  contextoSucursalInicial,
}: PedidoReposicionDetalleProps) {
  const router = useRouter();
  const { showSuccess, showError } = useToast();

  const [contextoUsuario, setContextoUsuario] = useState<ContextoUsuarioReposicion | null>(null);
  const [contextoActivo, setContextoActivo] = useState<ContextoActivoReposicion>({
    modo: modoInicial ?? 'pdv',
    ...(contextoSucursalInicial ? { contextoSucursalId: contextoSucursalInicial } : {}),
  });
  const [pedido, setPedido] = useState<PedidoDetalleType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editModalAbierto, setEditModalAbierto] = useState(false);
  const [modalCantidad, setModalCantidad] = useState<ModoCantidadLineas | null>(null);
  const [procesando, setProcesando] = useState(false);

  const cargarTodo = useCallback(async () => {
    if (!pedidoId) return;
    setIsLoading(true);
    setError(null);
    try {
      const ctxUsuario = await pedidoReposicionClient.obtenerContexto();
      const preferido: ContextoActivoReposicion | null = modoInicial
        ? {
            modo: modoInicial,
            ...(contextoSucursalInicial ? { contextoSucursalId: contextoSucursalInicial } : {}),
          }
        : leerContextoReposicionSesion();
      const ctxActivo = resolverContextoActivoValido(ctxUsuario, preferido);
      setContextoUsuario(ctxUsuario);
      setContextoActivo(ctxActivo);

      const data = await pedidoReposicionClient.obtenerPorId(pedidoId, ctxActivo);
      setPedido(data);
    } catch (err) {
      setPedido(null);
      setError(err instanceof Error ? err.message : 'No se pudo cargar el pedido de reposición.');
    } finally {
      setIsLoading(false);
    }
  }, [pedidoId, modoInicial, contextoSucursalInicial]);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  const esCentral = Boolean(
    contextoUsuario?.tieneAccesoCentral && contextoActivo.modo === 'central'
  );

  const puedeOperarComoPdvDelPedido = Boolean(
    !esCentral &&
      pedido &&
      (!contextoActivo.contextoSucursalId ||
        contextoActivo.contextoSucursalId === pedido.sucursalId)
  );

  const handleMarcarEnRevision = async () => {
    if (!pedido) return;
    setProcesando(true);
    try {
      const actualizado = await pedidoReposicionClient.marcarEnRevision(pedido.id);
      setPedido(actualizado);
      showSuccess(`Pedido ${actualizado.numero} marcado En Revisión.`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo marcar En Revisión.');
    } finally {
      setProcesando(false);
    }
  };

  const handleActualizarPedido = async (id: string, payload: PedidoReposicionActualizarInput) => {
    setProcesando(true);
    try {
      const actualizado = await pedidoReposicionClient.actualizar(id, payload, contextoActivo);
      setPedido(actualizado);
      setEditModalAbierto(false);
      showSuccess(`Pedido ${actualizado.numero} actualizado.`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo actualizar el pedido.');
      throw err;
    } finally {
      setProcesando(false);
    }
  };

  const handleCrearNoop = async (_payload: PedidoReposicionCrearInput) => {
    // No se usa en modo edición
  };

  const handleConfirmarCantidad = async (id: string, items: CantidadLineaInput[]) => {
    if (!modalCantidad) return;
    setProcesando(true);
    try {
      let actualizado: PedidoDetalleType;
      if (modalCantidad === 'enviar') {
        actualizado = await pedidoReposicionClient.enviarRemito(id, items);
        const rem = actualizado.remitos[0]?.numeroRemito;
        showSuccess(rem ? `Envío registrado con remito ${rem}.` : 'Envío registrado.');
      } else if (modalCantidad === 'recibir') {
        actualizado = await pedidoReposicionClient.confirmarRecepcion(id, items, contextoActivo);
        showSuccess(`Recepción confirmada en ${actualizado.sucursalNombre}.`);
      } else {
        actualizado = await pedidoReposicionClient.liberarReservas(id, items);
        showSuccess('Reserva liberada en Casa Central.');
      }
      setPedido(actualizado);
      setModalCantidad(null);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo completar la acción.');
      throw err;
    } finally {
      setProcesando(false);
    }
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
            <Button variant="secondary" onClick={() => void cargarTodo()}>
              Reintentar
            </Button>
          )}
        </div>
      </div>
    );
  }

  const bucketsActivos = obtenerBucketsActivosPedido(pedido);
  const unidadesSinEnviar = pedido.desgloseEstados.sinEnviar;
  const unidadesEnviadas = pedido.desgloseEstados.enviado;

  const itemColumns: TableColumn<PedidoReposicionItem>[] = [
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
      render: (item) => <strong>{item.cantidad}</strong>,
      align: 'right',
      width: '1%',
    },
    {
      key: 'sinStock',
      header: 'Sin stock',
      render: (item) => (
        <span className={item.desgloseEstados.sinStock > 0 ? styles.pendiente : undefined}>
          {item.desgloseEstados.sinStock}
        </span>
      ),
      align: 'right',
      width: '1%',
    },
    {
      key: 'sinEnviar',
      header: 'Sin enviar',
      render: (item) => item.desgloseEstados.sinEnviar,
      align: 'right',
      width: '1%',
    },
    {
      key: 'enviado',
      header: 'Enviado',
      render: (item) => item.desgloseEstados.enviado,
      align: 'right',
      width: '1%',
    },
    {
      key: 'recibido',
      header: 'Recibido',
      render: (item) => (
        <strong
          className={
            item.desgloseEstados.recibido >= item.cantidad ? styles.completo : undefined
          }
        >
          {item.desgloseEstados.recibido}
        </strong>
      ),
      align: 'right',
      width: '1%',
    },
    ...(esCentral
      ? ([
          {
            key: 'estadoCompras',
            header: 'Compras (interno)',
            render: (item) => (
              <div className={styles.comprasInternoCell}>
                {item.estadoCompras && (
                  <span className={styles.comprasEstadoTag}>
                    {ETIQUETA_ESTADO_COMPRAS[item.estadoCompras]}
                  </span>
                )}
                {(item.cantidadEnCompra ?? 0) > 0 && (
                  <span className={styles.comprasEnCompraHint}>
                    En compra (pend. ingreso Central): {item.cantidadEnCompra} u.
                  </span>
                )}
              </div>
            ),
          },
        ] as TableColumn<PedidoReposicionItem>[])
      : []),
  ];

  const remitoColumns: TableColumn<RemitoReposicion>[] = [
    {
      key: 'numeroRemito',
      header: 'Remito',
      render: (r) => <strong>{r.numeroRemito}</strong>,
    },
    {
      key: 'fecha',
      header: 'Fecha',
      render: (r) => formatFecha(r.fecha),
    },
    {
      key: 'enviadoPor',
      header: 'Enviado por',
      render: (r) => r.enviadoPorNombre || 'Casa Central',
    },
    {
      key: 'etapa',
      header: 'Estado',
      render: (r) => (
        <Badge variant={r.etapa === 'RECIBIDO' ? 'success' : 'warning'}>
          {r.etapa ? etiquetaStock('Traslado', undefined, r.etapa) : 'En tránsito'}
        </Badge>
      ),
    },
    {
      key: 'lineas',
      header: 'Detalle enviado / recibido',
      render: (r) => (
        <div className={styles.remitoLineas}>
          {r.lineas.map((l) => (
            <span key={l.id}>
              {l.productoCodigo ? `[${l.productoCodigo}] ` : ''}
              {l.productoNombre}: <strong>{l.cantidadEnviada}</strong> env. ·{' '}
              <strong>{l.cantidadRecibida}</strong> recib.
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'operacion',
      header: '',
      render: (r) =>
        r.trasladoOperacionId ? (
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => router.push(`/operaciones/${r.trasladoOperacionId}`)}
          >
            Ver traslado
            <ExternalLink size={13} aria-hidden="true" />
          </button>
        ) : null,
      align: 'right',
      width: '1%',
    },
  ];

  const compraColumns: TableColumn<PedidoReposicionCompraVinculada>[] = [
    {
      key: 'numero',
      header: 'Compra',
      render: (c) => <strong>{c.numero || `#${c.id.slice(0, 8)}`}</strong>,
    },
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
      key: 'recepcionCentral',
      header: 'Ingreso en Central',
      render: (c) =>
        c.cancelledAt ? (
          <Badge variant="danger">Cancelada</Badge>
        ) : (
          <Badge variant={varianteRecepcionCompra(c.estadoStock)}>
            {c.estadoStock ? etiquetaStock('Compra', c.estadoStock) : 'Pendiente'}
          </Badge>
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
            <h1 className={styles.title}>Pedido {pedido.numero}</h1>
            <span className={`${styles.urgenciaBadge} ${claseUrgencia(pedido.urgencia)}`}>
              Urgencia {ETIQUETA_URGENCIA[pedido.urgencia]}
            </span>
            {pedido.enRevision && (
              <span className={styles.revisionBadge}>
                <Lock size={12} aria-hidden="true" />
                En Revisión
              </span>
            )}
          </div>
          <div className={styles.bucketsRow}>
            {bucketsActivos.map(({ bucket, cantidad }) => (
              <span key={bucket} className={`${styles.bucketChip} ${claseBucket(bucket)}`}>
                {ETIQUETA_ESTADO_LOGISTICO[bucket]}: {cantidad} u.
              </span>
            ))}
          </div>
        </div>

        <div className={styles.actions}>
          {puedeOperarComoPdvDelPedido && pedido.editablePorPdv && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditModalAbierto(true)}
              disabled={procesando}
            >
              <Pencil size={15} aria-hidden="true" />
              Editar pedido
            </Button>
          )}

          {esCentral && !pedido.enRevision && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleMarcarEnRevision()}
              disabled={procesando}
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Marcar En Revisión
            </Button>
          )}

          {esCentral && unidadesSinEnviar > 0 && (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setModalCantidad('liberar')}
                disabled={procesando}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Liberar reserva ({unidadesSinEnviar})
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => setModalCantidad('enviar')}
                disabled={procesando}
              >
                <Truck size={15} aria-hidden="true" />
                Enviar remito ({unidadesSinEnviar})
              </Button>
            </>
          )}

          {puedeOperarComoPdvDelPedido && unidadesEnviadas > 0 && (
            <Button
              type="button"
              variant="primary"
              onClick={() => setModalCantidad('recibir')}
              disabled={procesando}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              Confirmar recepción ({unidadesEnviadas})
            </Button>
          )}
        </div>
      </div>

      <div className={styles.summaryRow}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Punto de Venta</span>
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
          <span className={styles.summaryLabel}>Progreso recibido</span>
          <span className={styles.summaryValue}>
            {pedido.resumenCantidades.recibido} / {pedido.resumenCantidades.solicitado} u.
          </span>
        </div>
      </div>

      {pedido.notas && (
        <div className={styles.notasBanner}>
          <span className={styles.notasLabel}>Notas del pedido:</span>
          <span>{pedido.notas}</span>
        </div>
      )}

      <Card title="Productos del pedido">
        <p className={styles.helperText}>
          Desglose de unidades solicitadas por etapa logística (un pedido puede tener unidades en
          distintas etapas simultáneamente).
        </p>
        <Table
          columns={itemColumns}
          data={pedido.items}
          getRowKey={(item) => item.id}
          emptyMessage="Este pedido no tiene productos registrados."
        />
      </Card>

      <Card title="Remitos de envío">
        <Table
          columns={remitoColumns}
          data={pedido.remitos}
          getRowKey={(r) => r.id}
          emptyMessage="Todavía no se emitieron remitos de envío para este pedido."
        />
      </Card>

      {esCentral && (
        <Card title="Compras vinculadas (interno Sucursal Central)">
          <p className={styles.helperText}>
            Hacé clic en una compra para abrirla en Operaciones y registrar la recepción física del
            proveedor en Casa Central (lo que convierte automáticamente las unidades en compra a
            stock reservado listo para enviar).
          </p>
          <Table
            columns={compraColumns}
            data={pedido.compras}
            getRowKey={(c) => c.id}
            onRowClick={(c) => router.push(`/operaciones/${c.id}`)}
            emptyMessage="Este pedido no tiene órdenes de compra vinculadas."
          />
        </Card>
      )}

      <PedidoModal
        abierto={editModalAbierto}
        pedidoEditar={pedido}
        sucursalesPdv={contextoUsuario?.pdvsAsignados ?? []}
        sucursalFijaId={pedido.sucursalId}
        submitting={procesando}
        onClose={() => setEditModalAbierto(false)}
        onCrear={handleCrearNoop}
        onActualizar={handleActualizarPedido}
      />

      <CantidadLineasModal
        abierto={Boolean(modalCantidad)}
        modo={modalCantidad ?? 'enviar'}
        pedido={pedido}
        submitting={procesando}
        onClose={() => setModalCantidad(null)}
        onConfirmar={handleConfirmarCantidad}
      />
    </div>
  );
}
