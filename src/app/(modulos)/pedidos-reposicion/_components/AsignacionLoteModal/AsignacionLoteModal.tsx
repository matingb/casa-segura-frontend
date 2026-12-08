'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, Trash2 } from 'lucide-react';
import Modal from '../../../../../components/ui/Modal/Modal';
import Button from '../../../../../components/ui/Button/Button';
import Input from '../../../../../components/ui/Input/Input';
import Select from '../../../../../components/ui/Select/Select';
import { proveedorClient, type Proveedor } from '../../../../../lib/api/proveedor.client';
import type {
  DemandaProductoCompras,
  LoteCompraRequest,
  LoteTrasladoRequest,
  NivelUrgencia,
} from '../../../../../lib/types/PedidoReposicion';
import { formatFecha } from '../../../../../lib/utils/formatters';
import {
  autoDistribuirPorAntiguedad,
  autoDistribuirPorUrgencia,
  ETIQUETA_URGENCIA,
  type ModoLoteCompras,
  validarAsignacionesLote,
} from '../../_lib/logicaReposicion';
import styles from './AsignacionLoteModal.module.css';

interface AsignacionLoteModalProps {
  abierto: boolean;
  modo: ModoLoteCompras;
  demandas: DemandaProductoCompras[];
  submitting: boolean;
  onClose: () => void;
  onQuitarProducto?: (productoId: string) => void;
  onConfirmarTraslado: (payload: LoteTrasladoRequest) => Promise<void> | void;
  onConfirmarCompra: (payload: LoteCompraRequest) => Promise<void> | void;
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

export default function AsignacionLoteModal({
  abierto,
  modo,
  demandas,
  submitting,
  onClose,
  onQuitarProducto,
  onConfirmarTraslado,
  onConfirmarCompra,
}: AsignacionLoteModalProps) {
  const esCompra = modo === 'compra';
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [proveedorId, setProveedorId] = useState('');
  const [numeroRemito, setNumeroRemito] = useState('');
  const [numeroFactura, setNumeroFactura] = useState('');
  const [comprasPorProducto, setComprasPorProducto] = useState<Record<string, number>>({});
  const [costosPorProducto, setCostosPorProducto] = useState<Record<string, string>>({});
  const [asignadoPorLinea, setAsignadoPorLinea] = useState<Record<string, number>>({});
  const [intentoEnvio, setIntentoEnvio] = useState(false);

  const demandaIdsKey = demandas.map((d) => d.productoId).join(',');

  useEffect(() => {
    if (!abierto || !esCompra) return;
    let vigente = true;
    proveedorClient
      .obtenerTodos()
      .then((lista) => {
        if (!vigente) return;
        setProveedores(lista);
        setProveedorId((prev) => prev || lista[0]?.id || '');
      })
      .catch((err) => console.error('Error cargando proveedores:', err));
    return () => {
      vigente = false;
    };
  }, [abierto, esCompra]);

  useEffect(() => {
    if (!abierto) return;
    setIntentoEnvio(false);
    setNumeroRemito('');
    setNumeroFactura('');

    const initCompras: Record<string, number> = {};
    const initCostos: Record<string, string> = {};
    const initAsignados: Record<string, number> = {};

    for (const demanda of demandas) {
      initCostos[demanda.productoId] =
        demanda.costoReposicionArs !== null ? String(demanda.costoReposicionArs) : '0';

      if (modo === 'traslado') {
        initCompras[demanda.productoId] = 0;
        const fifo = autoDistribuirPorAntiguedad(demanda.lineas, demanda.stockCentralDisponible);
        Object.assign(initAsignados, fifo);
      } else {
        const sugerido = demanda.faltante > 0 ? demanda.faltante : demanda.totalSolicitado;
        initCompras[demanda.productoId] = sugerido;
        const fifo = autoDistribuirPorAntiguedad(demanda.lineas, sugerido);
        Object.assign(initAsignados, fifo);
      }
    }

    setComprasPorProducto(initCompras);
    setCostosPorProducto(initCostos);
    setAsignadoPorLinea(initAsignados);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, modo, demandaIdsKey]);

  const validacion = useMemo(
    () =>
      validarAsignacionesLote(
        modo,
        demandas,
        comprasPorProducto,
        asignadoPorLinea,
        esCompra ? proveedorId : 'n/a'
      ),
    [modo, demandas, comprasPorProducto, asignadoPorLinea, esCompra, proveedorId]
  );

  if (!abierto || demandas.length === 0) return null;

  const distribuirGlobal = (
    accion: 'fecha' | 'urgencia' | 'faltantes' | 'todo' | 'limpiar'
  ) => {
    const proxCompras = { ...comprasPorProducto };
    const proxAsignados = { ...asignadoPorLinea };

    for (const demanda of demandas) {
      if (accion === 'limpiar') {
        if (esCompra) proxCompras[demanda.productoId] = 0;
        for (const l of demanda.lineas) proxAsignados[l.lineaId] = 0;
        continue;
      }
      if (accion === 'faltantes' && esCompra) {
        proxCompras[demanda.productoId] = demanda.faltante;
        Object.assign(
          proxAsignados,
          autoDistribuirPorAntiguedad(demanda.lineas, demanda.faltante)
        );
        continue;
      }
      if (accion === 'todo' && esCompra) {
        proxCompras[demanda.productoId] = demanda.totalSolicitado;
        Object.assign(
          proxAsignados,
          autoDistribuirPorAntiguedad(demanda.lineas, demanda.totalSolicitado)
        );
        continue;
      }

      const disponible = esCompra
        ? Math.max(0, proxCompras[demanda.productoId] ?? 0)
        : demanda.stockCentralDisponible;
      const mapa =
        accion === 'fecha'
          ? autoDistribuirPorAntiguedad(demanda.lineas, disponible)
          : autoDistribuirPorUrgencia(demanda.lineas, disponible);
      for (const l of demanda.lineas) {
        proxAsignados[l.lineaId] = mapa[l.lineaId] ?? 0;
      }
    }

    setComprasPorProducto(proxCompras);
    setAsignadoPorLinea(proxAsignados);
  };

  const cambiarCantidadLinea = (lineaId: string, raw: string) => {
    const parsed = raw === '' ? 0 : Math.max(0, Math.floor(Number(raw)));
    setAsignadoPorLinea((prev) => ({
      ...prev,
      [lineaId]: Number.isFinite(parsed) ? parsed : 0,
    }));
  };

  const handleConfirmar = async () => {
    setIntentoEnvio(true);
    if (!validacion.valido) return;

    if (!esCompra) {
      await onConfirmarTraslado({
        productos: demandas.map((d) => ({
          productoId: d.productoId,
          asignaciones: d.lineas.map((l) => ({
            lineaId: l.lineaId,
            cantidad: asignadoPorLinea[l.lineaId] ?? 0,
          })),
        })),
      });
      return;
    }

    await onConfirmarCompra({
      proveedorId,
      numeroRemito: numeroRemito.trim() || undefined,
      numeroFactura: numeroFactura.trim() || undefined,
      productos: demandas.map((d) => {
        const costoNum = Number(costosPorProducto[d.productoId] ?? 0);
        return {
          productoId: d.productoId,
          cantidadComprar: comprasPorProducto[d.productoId] ?? 0,
          costoUnitArs: Number.isFinite(costoNum) && costoNum >= 0 ? costoNum : 0,
          asignaciones: d.lineas.map((l) => ({
            lineaId: l.lineaId,
            cantidad: asignadoPorLinea[l.lineaId] ?? 0,
          })),
        };
      }),
    });
  };

  const excedenteStock = esCompra
    ? Math.max(0, validacion.totalComprado - validacion.totalAsignado)
    : 0;

  return (
    <Modal
      title={esCompra ? 'Orden de Compra y Asignación a Pedidos' : 'Traslado de Stock a Pedidos'}
      size="wide"
      onClose={onClose}
      footer={
        <div className={styles.footerWrap}>
          <div className={styles.footerSummary}>
            {esCompra ? (
              <>
                <span>
                  A comprar: <strong className={styles.statStrong}>{validacion.totalComprado} u.</strong>
                </span>
                <span>·</span>
                <span>
                  A pre-asignar:{' '}
                  <strong className={styles.statStrong}>{validacion.totalAsignado} u.</strong>
                </span>
                {excedenteStock > 0 && (
                  <>
                    <span>·</span>
                    <span>
                      Excedente a stock Central:{' '}
                      <strong className={styles.statOk}>{excedenteStock} u.</strong>
                    </span>
                  </>
                )}
              </>
            ) : (
              <span>
                Total a reservar para traslado:{' '}
                <strong className={styles.statStrong}>{validacion.totalAsignado} u.</strong>
              </span>
            )}
          </div>

          <div className={styles.footerActions}>
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => void handleConfirmar()}
              disabled={submitting}
            >
              {submitting
                ? 'Procesando...'
                : esCompra
                  ? 'Confirmar compra'
                  : 'Confirmar traslado'}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.body}>
        {esCompra ? (
          <>
            <div className={styles.infoNote}>
              Al confirmar se registrará una <strong>Operación de Compra</strong> pendiente de pago y
              recepción. Las unidades asignadas saldrán de la pestaña Compras en estado{' '}
              <strong>En compra</strong> y pasarán automáticamente a <strong>Reservado para envío</strong>{' '}
              cuando registres el ingreso físico en Casa Central.
            </div>
            <div className={styles.compraConfigGrid}>
              <Select
                label="Proveedor"
                required
                value={proveedorId}
                onChange={(e) => setProveedorId(e.target.value)}
              >
                <option value="">Seleccionar proveedor</option>
                {proveedores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </Select>
              <Input
                label="Número de remito (opcional)"
                value={numeroRemito}
                onChange={(e) => setNumeroRemito(e.target.value)}
                placeholder="Ej: R-0001-000123"
              />
              <Input
                label="Número de factura (opcional)"
                value={numeroFactura}
                onChange={(e) => setNumeroFactura(e.target.value)}
                placeholder="Ej: A-0001-000456"
              />
            </div>
          </>
        ) : (
          <div className={styles.infoNote}>
            Las unidades asignadas se descontarán inmediatamente del <strong>Stock disponible</strong> de
            Casa Central y quedarán en <strong>Reservado para envío</strong> listas para despachar por remito.
          </div>
        )}

        <div className={styles.quickBar}>
          <span className={styles.quickLabel}>Distribución rápida</span>
          <div className={styles.quickButtons}>
            <button
              type="button"
              className={styles.quickBtn}
              onClick={() => distribuirGlobal('fecha')}
            >
              Por antigüedad
            </button>
            <button
              type="button"
              className={styles.quickBtn}
              onClick={() => distribuirGlobal('urgencia')}
            >
              Por urgencia
            </button>
            {esCompra && (
              <>
                <button
                  type="button"
                  className={`${styles.quickBtn} ${styles.quickBtnAccent}`}
                  onClick={() => distribuirGlobal('faltantes')}
                >
                  Comprar faltantes
                </button>
                <button
                  type="button"
                  className={styles.quickBtn}
                  onClick={() => distribuirGlobal('todo')}
                >
                  Comprar todo lo solicitado
                </button>
              </>
            )}
            <button
              type="button"
              className={styles.quickBtn}
              onClick={() => distribuirGlobal('limpiar')}
            >
              Limpiar
            </button>
          </div>
        </div>

        {demandas.map((demanda) => {
          const cantCompra = esCompra ? comprasPorProducto[demanda.productoId] ?? 0 : 0;
          const prodVal = validacion.porProducto[demanda.productoId] ?? {
            valido: true,
            errores: [],
            totalAsignado: 0,
            totalDisponible: esCompra ? cantCompra : demanda.stockCentralDisponible,
            remanenteSinAsignar: esCompra ? cantCompra : demanda.stockCentralDisponible,
          };
          const excedido = prodVal.remanenteSinAsignar < 0;
          const sinStockTraslado = !esCompra && demanda.stockCentralDisponible === 0;

          return (
            <section
              key={demanda.productoId}
              className={`${styles.productCard} ${excedido ? styles.productCardError : ''}`}
            >
              <div className={styles.productHeader}>
                <div>
                  <div className={styles.prodTitleRow}>
                    <span className={styles.prodTitle}>{demanda.productoNombre}</span>
                    <span className={styles.prodCode}>{demanda.productoCodigo}</span>
                  </div>
                  <div className={styles.prodStats}>
                    <span>
                      Solicitado: <strong className={styles.statStrong}>{demanda.totalSolicitado} u.</strong>
                    </span>
                    <span>·</span>
                    <span>
                      Stock Central:{' '}
                      <strong
                        className={
                          demanda.stockCentralDisponible === 0
                            ? styles.statDanger
                            : styles.statStrong
                        }
                      >
                        {demanda.stockCentralDisponible} u.
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      {esCompra ? 'Asignado de compra:' : 'A trasladar:'}{' '}
                      <strong className={excedido ? styles.statDanger : styles.statOk}>
                        {prodVal.totalAsignado} / {prodVal.totalDisponible}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className={styles.prodControls}>
                  {esCompra ? (
                    <>
                      <label className={styles.inlineField}>
                        Costo unit. ($):
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          aria-label={`Costo unitario de ${demanda.productoNombre}`}
                          value={costosPorProducto[demanda.productoId] ?? '0'}
                          onChange={(e) =>
                            setCostosPorProducto((prev) => ({
                              ...prev,
                              [demanda.productoId]: e.target.value,
                            }))
                          }
                          className={`${styles.numInput} ${styles.costInput}`}
                        />
                      </label>
                      <label className={styles.inlineField}>
                        Comprar:
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label={`Cantidad a comprar de ${demanda.productoNombre}`}
                          value={cantCompra}
                          onChange={(e) => {
                            const val = Math.max(0, Math.floor(Number(e.target.value) || 0));
                            setComprasPorProducto((prev) => ({
                              ...prev,
                              [demanda.productoId]: val,
                            }));
                          }}
                          className={styles.numInput}
                        />
                      </label>
                      {demanda.faltante > 0 && cantCompra !== demanda.faltante && (
                        <button
                          type="button"
                          className={`${styles.quickBtn} ${styles.quickBtnAccent}`}
                          onClick={() => {
                            setComprasPorProducto((prev) => ({
                              ...prev,
                              [demanda.productoId]: demanda.faltante,
                            }));
                            setAsignadoPorLinea((prev) => ({
                              ...prev,
                              ...autoDistribuirPorAntiguedad(demanda.lineas, demanda.faltante),
                            }));
                          }}
                        >
                          +{demanda.faltante} faltante
                        </button>
                      )}
                    </>
                  ) : (
                    sinStockTraslado && (
                      <span className={styles.noStockMsg}>
                        Sin stock disponible para trasladar
                      </span>
                    )
                  )}

                  {demandas.length > 1 && onQuitarProducto && (
                    <button
                      type="button"
                      className={styles.removeProdBtn}
                      onClick={() => onQuitarProducto(demanda.productoId)}
                      aria-label={`Quitar ${demanda.productoNombre} del lote`}
                      title="Quitar producto del lote"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.linesList}>
                {demanda.lineas.map((linea) => {
                  const asignado = asignadoPorLinea[linea.lineaId] ?? 0;
                  const completa = asignado >= linea.cantidadPendiente && asignado > 0;
                  const superaLinea = asignado > linea.cantidadPendiente;
                  const saldoPosterior = Math.max(0, linea.cantidadPendiente - asignado);

                  return (
                    <div
                      key={linea.lineaId}
                      className={`${styles.lineRow} ${superaLinea ? styles.lineRowError : ''} ${
                        sinStockTraslado ? styles.lineRowDisabled : ''
                      }`}
                    >
                      <div className={styles.lineInfo}>
                        <span className={styles.orderCode}>{linea.pedidoNumero}</span>
                        <span className={styles.branchName}>{linea.sucursalNombre}</span>
                        <span>·</span>
                        <span className={styles.dateSpan}>
                          <CalendarClock size={12} aria-hidden="true" />
                          {formatFecha(linea.fecha)}
                        </span>
                        <span>·</span>
                        <span className={claseUrgencia(linea.urgencia)}>
                          {ETIQUETA_URGENCIA[linea.urgencia]}
                        </span>
                      </div>

                      <div className={styles.lineControls}>
                        <span className={styles.pendingInfo}>
                          {linea.cantidadPendiente} u.
                          {linea.cantidadYaCubierta > 0 && (
                            <span className={styles.alreadySub}>
                              ({linea.cantidadYaCubierta}/{linea.cantidadSolicitada} cub.)
                            </span>
                          )}
                        </span>

                        <input
                          type="number"
                          min={0}
                          max={linea.cantidadPendiente}
                          step={1}
                          disabled={sinStockTraslado}
                          aria-label={`Asignar ${demanda.productoNombre} al pedido ${linea.pedidoNumero}`}
                          value={asignado}
                          onChange={(e) => cambiarCantidadLinea(linea.lineaId, e.target.value)}
                          className={styles.numInput}
                        />

                        <button
                          type="button"
                          disabled={sinStockTraslado}
                          className={styles.quickBtn}
                          onClick={() => {
                            const libreParaLinea = Math.max(
                              0,
                              prodVal.remanenteSinAsignar + asignado
                            );
                            const maxAsignable = Math.min(
                              linea.cantidadPendiente,
                              libreParaLinea
                            );
                            cambiarCantidadLinea(linea.lineaId, String(maxAsignable));
                          }}
                        >
                          Máx
                        </button>

                        <span
                          className={`${styles.lineStatus} ${
                            completa
                              ? styles.statusFull
                              : asignado > 0
                                ? styles.statusPartial
                                : styles.statusNone
                          }`}
                        >
                          {completa
                            ? 'Completa'
                            : asignado > 0
                              ? `Parcial · quedan ${saldoPosterior}`
                              : 'Sin asignar'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {(intentoEnvio || validacion.errores.some((e) => e.includes('supera'))) &&
          validacion.errores.length > 0 && (
            <div className={styles.errorBox} role="alert">
              {validacion.errores.map((err, idx) => (
                <div key={idx} className={styles.errorItem}>
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>{err}</span>
                </div>
              ))}
            </div>
          )}
      </div>
    </Modal>
  );
}
