'use client';

import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  Lock,
  Package,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import Button from '../../../../../components/ui/Button/Button';
import type {
  BucketEtapaPedido,
  NivelUrgencia,
  PedidoReposicion,
  PedidoReposicionItem,
} from '../../../../../lib/types/PedidoReposicion';
import { formatFecha } from '../../../../../lib/utils/formatters';
import {
  ETIQUETA_ESTADO_COMPRAS,
  ETIQUETA_ESTADO_LOGISTICO,
  ETIQUETA_URGENCIA,
  obtenerBucketsActivosPedido,
} from '../../_lib/logicaReposicion';
import styles from './PedidosLista.module.css';

interface PedidosListaProps {
  pedidos: PedidoReposicion[];
  esCentral: boolean;
  puedeRecibirEnPdv: (sucursalId: string) => boolean;
  colapsados: Record<string, boolean>;
  onToggleColapso: (pedidoId: string) => void;
  onVerDetalle: (pedidoId: string) => void;
  onNuevoPedido: () => void;
  onEditarPedido?: (pedido: PedidoReposicion) => void;
  onMarcarEnRevision?: (pedido: PedidoReposicion) => void;
  onAbrirProductoEnCompras?: (productoId: string) => void;
  onLiberarReserva?: (pedido: PedidoReposicion) => void;
  onEnviarRemito?: (pedido: PedidoReposicion) => void;
  onConfirmarRecepcion?: (pedido: PedidoReposicion) => void;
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

function obtenerSegmentosEstadoLinea(
  linea: PedidoReposicionItem,
  esCentral: boolean,
  enRevision: boolean
): Array<{ texto: string; clase: string }> {
  const b = linea.desgloseEstados;
  const enCompra = esCentral ? (linea.cantidadEnCompra ?? 0) : 0;
  const sinStockLibre = Math.max(0, b.sinStock - enCompra);
  const activos =
    Number(b.recibido > 0) +
    Number(b.enviado > 0) +
    Number(b.sinEnviar > 0) +
    Number(enCompra > 0) +
    Number(sinStockLibre > 0);

  if (activos > 1) {
    const segs: Array<{ texto: string; clase: string }> = [];
    if (b.recibido > 0) segs.push({ texto: `${b.recibido} recib.`, clase: styles.bucketRecibido });
    if (b.enviado > 0) segs.push({ texto: `${b.enviado} env.`, clase: styles.bucketEnviado });
    if (b.sinEnviar > 0) segs.push({ texto: `${b.sinEnviar} sin enviar`, clase: styles.bucketSinEnviar });
    if (enCompra > 0) segs.push({ texto: `${enCompra} en compra`, clase: styles.enCompraTag });
    if (sinStockLibre > 0) segs.push({ texto: `${sinStockLibre} sin stock`, clase: styles.bucketSinStock });
    return segs;
  }

  if (b.recibido > 0) return [{ texto: 'Recibido', clase: styles.bucketRecibido }];
  if (b.enviado > 0) return [{ texto: 'Enviado', clase: styles.bucketEnviado }];
  if (b.sinEnviar > 0) {
    if (esCentral && linea.estadoCompras && linea.estadoCompras !== 'pendiente') {
      return [
        {
          texto: `${ETIQUETA_ESTADO_COMPRAS[linea.estadoCompras]} (sin enviar)`,
          clase: styles.bucketSinEnviar,
        },
      ];
    }
    return [{ texto: 'Sin enviar', clase: styles.bucketSinEnviar }];
  }
  if (enCompra > 0) {
    return [{ texto: `En compra (${enCompra} u.)`, clase: styles.enCompraTag }];
  }
  if (!esCentral && enRevision) {
    return [{ texto: 'En Revisión', clase: styles.bucketSinEnviar }];
  }
  return [
    {
      texto: esCentral ? 'Pendiente' : 'Sin stock',
      clase: styles.bucketSinStock,
    },
  ];
}

export default function PedidosLista({
  pedidos,
  esCentral,
  puedeRecibirEnPdv,
  colapsados,
  onToggleColapso,
  onVerDetalle,
  onNuevoPedido,
  onEditarPedido,
  onMarcarEnRevision,
  onAbrirProductoEnCompras,
  onLiberarReserva,
  onEnviarRemito,
  onConfirmarRecepcion,
}: PedidosListaProps) {
  if (pedidos.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Package size={30} color="#9ca3af" />
        <p className={styles.emptyTitle}>No hay pedidos de reposición para los filtros actuales.</p>
        <Button variant="primary" onClick={onNuevoPedido}>
          Nuevo pedido
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.list}>
      {pedidos.map((pedido) => {
        const expandido = !colapsados[pedido.id];
        const lineas = pedido.items ?? [];
        const bucketsActivos = [...obtenerBucketsActivosPedido(pedido)].reverse();
        const rc = pedido.resumenCantidades;
        const puedeRecibir = !esCentral && puedeRecibirEnPdv(pedido.sucursalId) && rc.enTransito > 0;

        return (
          <section key={pedido.id} className={styles.orderCard}>
            <div className={styles.cardHeader}>
              <div className={styles.headerLeft}>
                <button
                  type="button"
                  onClick={() => onToggleColapso(pedido.id)}
                  aria-expanded={expandido}
                  aria-label={`${expandido ? 'Contraer' : 'Expandir'} pedido ${pedido.numero}`}
                  className={styles.collapseBtn}
                >
                  {expandido ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>

                <div className={styles.metaRow}>
                  <button
                    type="button"
                    className={styles.orderNum}
                    onClick={() => onVerDetalle(pedido.id)}
                  >
                    {pedido.numero}
                  </button>

                  {esCentral && (
                    <>
                      <span className={styles.sep}>·</span>
                      <span className={styles.branchName}>{pedido.sucursalNombre}</span>
                    </>
                  )}

                  <span className={styles.sep}>·</span>
                  <span className={styles.dateText}>{formatFecha(pedido.fecha)}</span>

                  <span className={styles.sep}>·</span>
                  <span className={claseUrgencia(pedido.urgencia)}>
                    Urgencia {ETIQUETA_URGENCIA[pedido.urgencia]}
                  </span>

                  {pedido.enRevision && pedido.estado !== 'recibido' && (
                    <span className={styles.revisionTag} title="Pedido tomado por Central — edición bloqueada">
                      <Lock size={11} aria-hidden="true" />
                      En Revisión
                    </span>
                  )}

                  {esCentral && (rc.enCompra ?? 0) > 0 && (
                    <span className={styles.enCompraTag}>
                      En compra: {rc.enCompra} u.
                    </span>
                  )}
                </div>

                {pedido.notas && <p className={styles.notesLine}>Nota: {pedido.notas}</p>}
              </div>

              <div className={styles.headerRight}>
                <div className={styles.statusSummary}>
                  {bucketsActivos.length <= 1 ? (
                    <span className={claseBucket(bucketsActivos[0]?.bucket ?? 'sin_stock')}>
                      {pedido.enRevision && (bucketsActivos[0]?.bucket ?? 'sin_stock') === 'sin_stock'
                        ? 'En Revisión'
                        : ETIQUETA_ESTADO_LOGISTICO[bucketsActivos[0]?.bucket ?? 'sin_stock']}
                    </span>
                  ) : (
                    bucketsActivos.map((entry, idx) => (
                      <span key={entry.bucket}>
                        {idx > 0 && <span className={styles.sep}> · </span>}
                        <span className={claseBucket(entry.bucket)}>
                          {ETIQUETA_ESTADO_LOGISTICO[entry.bucket]}{' '}
                          <span className={styles.qtyMono}>({entry.cantidad} u.)</span>
                        </span>
                      </span>
                    ))
                  )}
                </div>

                {!esCentral && pedido.editablePorPdv && onEditarPedido && (
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => onEditarPedido(pedido)}
                  >
                    <Pencil size={13} aria-hidden="true" />
                    Editar
                  </button>
                )}

                {esCentral && !pedido.enRevision && pedido.estado !== 'recibido' && onMarcarEnRevision && (
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => onMarcarEnRevision(pedido)}
                  >
                    <ShieldCheck size={14} aria-hidden="true" />
                    Marcar En Revisión
                  </button>
                )}

                {esCentral && rc.listoParaEnviar > 0 && onLiberarReserva && (
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => onLiberarReserva(pedido)}
                    title="Devolver unidades reservadas al stock disponible de Casa Central"
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    Liberar
                  </button>
                )}

                {esCentral && rc.listoParaEnviar > 0 && onEnviarRemito && (
                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
                    onClick={() => onEnviarRemito(pedido)}
                  >
                    <Truck size={14} aria-hidden="true" />
                    Enviar ({rc.listoParaEnviar} u.)
                  </button>
                )}

                {puedeRecibir && onConfirmarRecepcion && (
                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.actionBtnSuccess}`}
                    onClick={() => onConfirmarRecepcion(pedido)}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Confirmar recepción ({rc.enTransito} u.)
                  </button>
                )}

                <button
                  type="button"
                  className={styles.actionBtn}
                  onClick={() => onVerDetalle(pedido.id)}
                  aria-label={`Ver detalle de ${pedido.numero}`}
                >
                  <Eye size={14} aria-hidden="true" />
                  Detalle
                </button>
              </div>
            </div>

            {expandido && lineas.length > 0 && (
              <div className={styles.tableWrap}>
                <table className={styles.linesTable}>
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th className={styles.numCol}>Solicitado</th>
                      {esCentral && <th className={styles.numCol}>Asignado</th>}
                      <th className={styles.numCol}>Enviado</th>
                      <th className={styles.numCol}>Recibido</th>
                      <th>Estado</th>
                      {esCentral && <th className={styles.numCol}>Acción</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((linea) => {
                      const segmentos = obtenerSegmentosEstadoLinea(
                        linea,
                        esCentral,
                        pedido.enRevision
                      );
                      const pendienteEnCompras = (linea.pendienteCompras ?? 0) > 0;

                      return (
                        <tr key={linea.id}>
                          <td>
                            <div className={styles.prodName}>{linea.productoNombre}</div>
                            <div className={styles.prodMeta}>
                              {linea.productoCodigo}
                              {linea.productoMarca ? ` · ${linea.productoMarca}` : ''}
                            </div>
                          </td>

                          <td className={styles.numCol}>{linea.cantidad} u.</td>

                          {esCentral && (
                            <td className={styles.numCol}>
                              <span className={linea.cantidadAsignada > 0 ? undefined : styles.mutedZero}>
                                {linea.cantidadAsignada} / {linea.cantidad}
                              </span>
                            </td>
                          )}

                          <td className={styles.numCol}>
                            <span className={linea.cantidadEnviada > 0 ? undefined : styles.mutedZero}>
                              {linea.cantidadEnviada} / {linea.cantidad}
                            </span>
                          </td>

                          <td className={styles.numCol}>
                            <span className={linea.cantidadRecibida > 0 ? undefined : styles.mutedZero}>
                              {linea.cantidadRecibida} / {linea.cantidad}
                            </span>
                          </td>

                          <td>
                            {segmentos.map((seg, idx) => (
                              <span key={idx}>
                                {idx > 0 && <span className={styles.sep}> · </span>}
                                <span className={seg.clase}>{seg.texto}</span>
                              </span>
                            ))}
                          </td>

                          {esCentral && (
                            <td className={styles.numCol}>
                              {pendienteEnCompras && onAbrirProductoEnCompras ? (
                                <button
                                  type="button"
                                  className={styles.linkBtn}
                                  onClick={() => onAbrirProductoEnCompras(linea.productoId)}
                                >
                                  Gestionar
                                </button>
                              ) : (
                                <span className={styles.mutedZero}>—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
