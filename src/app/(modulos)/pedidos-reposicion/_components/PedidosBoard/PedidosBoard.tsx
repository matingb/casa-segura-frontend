'use client';

import { CheckCircle2, Lock, Pencil, RotateCcw, Truck } from 'lucide-react';
import type {
  BucketEtapaPedido,
  EstadoLogisticoPedido,
  NivelUrgencia,
  PedidoReposicion,
} from '../../../../../lib/types/PedidoReposicion';
import { formatFecha } from '../../../../../lib/utils/formatters';
import {
  ETIQUETA_BUCKET_COMPACTA,
  ETIQUETA_ESTADO_LOGISTICO,
  ETIQUETA_URGENCIA,
  ORDEN_BUCKETS_BOARD,
  obtenerBucketsActivosPedido,
  obtenerCantidadLineaEnBucket,
} from '../../_lib/logicaReposicion';
import styles from './PedidosBoard.module.css';

interface PedidosBoardProps {
  pedidos: PedidoReposicion[];
  esCentral: boolean;
  puedeRecibirEnPdv: (sucursalId: string) => boolean;
  estadosSeleccionados: EstadoLogisticoPedido[];
  onVerDetalle: (pedidoId: string) => void;
  onEditarPedido?: (pedido: PedidoReposicion) => void;
  onAbrirProductoEnCompras?: (productoId: string) => void;
  onLiberarReserva?: (pedido: PedidoReposicion) => void;
  onEnviarRemito?: (pedido: PedidoReposicion) => void;
  onConfirmarRecepcion?: (pedido: PedidoReposicion) => void;
}

function claseColumna(bucket: BucketEtapaPedido): string {
  switch (bucket) {
    case 'sin_stock':
      return styles.colSinStock;
    case 'asignado_sin_enviar':
      return styles.colSinEnviar;
    case 'enviado':
      return styles.colEnviado;
    case 'recibido':
      return styles.colRecibido;
  }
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

export default function PedidosBoard({
  pedidos,
  esCentral,
  puedeRecibirEnPdv,
  estadosSeleccionados,
  onVerDetalle,
  onEditarPedido,
  onAbrirProductoEnCompras,
  onLiberarReserva,
  onEnviarRemito,
  onConfirmarRecepcion,
}: PedidosBoardProps) {
  const bucketsFiltrados = ORDEN_BUCKETS_BOARD.filter((b) =>
    estadosSeleccionados.includes(b)
  );
  const columnasVisibles: BucketEtapaPedido[] =
    bucketsFiltrados.length > 0 ? bucketsFiltrados : ORDEN_BUCKETS_BOARD;

  const agrupado = new Map<
    BucketEtapaPedido,
    Array<{
      pedido: PedidoReposicion;
      cantidadBucket: number;
      otrosBuckets: Array<{ bucket: BucketEtapaPedido; cantidad: number }>;
    }>
  >();

  for (const col of columnasVisibles) {
    agrupado.set(col, []);
  }

  for (const pedido of pedidos) {
    const activos = obtenerBucketsActivosPedido(pedido);
    for (const entrada of activos) {
      const lista = agrupado.get(entrada.bucket);
      if (!lista) continue;
      lista.push({
        pedido,
        cantidadBucket: entrada.cantidad,
        otrosBuckets: activos.filter((o) => o.bucket !== entrada.bucket),
      });
    }
  }

  return (
    <div className={styles.boardWrap}>
      <div className={styles.columnsGrid}>
        {columnasVisibles.map((bucket) => {
          const tarjetas = agrupado.get(bucket) ?? [];

          return (
            <section
              key={bucket}
              className={styles.column}
              aria-label={`Columna ${ETIQUETA_ESTADO_LOGISTICO[bucket]}`}
            >
              <div className={styles.columnHeader}>
                <h2 className={`${styles.columnTitle} ${claseColumna(bucket)}`}>
                  {ETIQUETA_ESTADO_LOGISTICO[bucket]}
                </h2>
              </div>

              <div className={styles.cardsList}>
                {tarjetas.length === 0 ? (
                  <p className={styles.emptyCol}>Sin pedidos</p>
                ) : (
                  tarjetas.map(({ pedido, cantidadBucket, otrosBuckets }) => {
                    const esPartido = otrosBuckets.length > 0;
                    const lineas = pedido.items ?? [];
                    const lineasEnColumna = lineas
                      .map((linea) => ({
                        linea,
                        qty: obtenerCantidadLineaEnBucket(linea, bucket),
                      }))
                      .filter((x) => x.qty > 0);
                    const primeraPendienteCompras = esCentral
                      ? lineas.find((l) => (l.pendienteCompras ?? 0) > 0)
                      : undefined;

                    return (
                      <article key={`${bucket}-${pedido.id}`} className={styles.card}>
                        <div className={styles.cardTop}>
                          <button
                            type="button"
                            className={styles.orderNumBtn}
                            onClick={() => onVerDetalle(pedido.id)}
                          >
                            {pedido.numero}
                          </button>
                          <span className={claseUrgencia(pedido.urgencia)}>
                            {ETIQUETA_URGENCIA[pedido.urgencia]}
                          </span>
                        </div>

                        <div className={styles.cardMeta}>
                          <span className={styles.branchName}>
                            {esCentral
                              ? pedido.sucursalNombre
                              : `${lineasEnColumna.length} ${
                                  lineasEnColumna.length === 1 ? 'producto' : 'productos'
                                }`}
                          </span>
                          <span>{formatFecha(pedido.fecha)}</span>
                        </div>

                        {(pedido.enRevision ||
                          (esCentral && (pedido.resumenCantidades.enCompra ?? 0) > 0)) && (
                          <div className={styles.tagsRow}>
                            {pedido.enRevision && bucket === 'sin_stock' && (
                              <span className={styles.revisionBadge}>
                                <Lock size={10} aria-hidden="true" />
                                En Revisión
                              </span>
                            )}
                            {esCentral &&
                              bucket === 'sin_stock' &&
                              (pedido.resumenCantidades.enCompra ?? 0) > 0 && (
                                <span className={styles.enCompraBadge}>
                                  En compra: {pedido.resumenCantidades.enCompra} u.
                                </span>
                              )}
                          </div>
                        )}

                        {esPartido && (
                          <div className={styles.dualityNotice}>
                            <span className={styles.parcialStrong}>Parcial</span>
                            {' · '}
                            {otrosBuckets.map((o, idx) => (
                              <span key={o.bucket} className={claseColumna(o.bucket)}>
                                {idx > 0 ? ' · ' : ''}
                                {o.cantidad} {ETIQUETA_BUCKET_COMPACTA[o.bucket]}
                              </span>
                            ))}
                          </div>
                        )}

                        <ul className={styles.linesList}>
                          {lineasEnColumna.map(({ linea, qty }) => (
                            <li key={linea.id} className={styles.lineItem}>
                              <span className={styles.lineName}>{linea.productoNombre}</span>
                              <span className={styles.lineQty}>
                                {qty < linea.cantidad ? `${qty}/${linea.cantidad}` : `${qty} u.`}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {bucket === 'sin_stock' &&
                          !esCentral &&
                          pedido.editablePorPdv &&
                          onEditarPedido && (
                            <div className={styles.cardActions}>
                              <button
                                type="button"
                                className={styles.cardBtn}
                                onClick={() => onEditarPedido(pedido)}
                              >
                                <Pencil size={12} aria-hidden="true" />
                                Editar
                              </button>
                            </div>
                          )}

                        {bucket === 'sin_stock' &&
                          esCentral &&
                          primeraPendienteCompras &&
                          onAbrirProductoEnCompras && (
                            <div className={styles.cardActions}>
                              <button
                                type="button"
                                className={styles.cardBtn}
                                onClick={() =>
                                  onAbrirProductoEnCompras(primeraPendienteCompras.productoId)
                                }
                              >
                                Gestionar en Compras
                              </button>
                            </div>
                          )}

                        {bucket === 'asignado_sin_enviar' && esCentral && (
                          <div className={styles.cardActions}>
                            {onLiberarReserva && (
                              <button
                                type="button"
                                className={styles.cardBtn}
                                onClick={() => onLiberarReserva(pedido)}
                              >
                                <RotateCcw size={12} aria-hidden="true" />
                                Liberar
                              </button>
                            )}
                            {onEnviarRemito && (
                              <button
                                type="button"
                                className={`${styles.cardBtn} ${styles.cardBtnPrimary}`}
                                onClick={() => onEnviarRemito(pedido)}
                              >
                                <Truck size={12} aria-hidden="true" />
                                {esPartido ? `Enviar (${cantidadBucket})` : 'Enviar'}
                              </button>
                            )}
                          </div>
                        )}

                        {bucket === 'enviado' &&
                          !esCentral &&
                          puedeRecibirEnPdv(pedido.sucursalId) &&
                          onConfirmarRecepcion && (
                            <div className={styles.cardActions}>
                              <button
                                type="button"
                                className={`${styles.cardBtn} ${styles.cardBtnSuccess}`}
                                onClick={() => onConfirmarRecepcion(pedido)}
                              >
                                <CheckCircle2 size={12} aria-hidden="true" />
                                {esPartido ? `Recibir (${cantidadBucket})` : 'Confirmar recepción'}
                              </button>
                            </div>
                          )}
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
