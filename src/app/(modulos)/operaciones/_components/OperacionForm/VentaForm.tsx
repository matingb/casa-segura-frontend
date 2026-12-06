'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Input from '../../../../../components/ui/Input/Input';
import Select from '../../../../../components/ui/Select/Select';
import { useSucursales } from '../../../../../context/SucursalContext';
import { OperacionItemInput } from '../../../../../lib/types/OperacionCrear';
import { useOperacionCrear, type EdicionOperacion } from '../../_hooks/useOperacionCrear';
import { clienteClient } from '../../../../../lib/api/cliente.client';
import { Cliente } from '../../../../../lib/types/Cliente';
import {
  descuentoEngineClient,
  EvaluacionOperacionResultado,
} from '../../../../../lib/api/descuento-engine.client';
import { formatARS, formatPorcentaje } from '../../../../../lib/utils/formatters';
import ItemsEditor, { importeItem } from './ItemsEditor';
import EntregaVentaEditor, { type ModoEntregaVenta } from './EntregaVentaEditor';
import PagoEditor from './PagoEditor';
import ResumenOperacion from './ResumenOperacion';
import OperacionFormLayout from './OperacionFormLayout';
import { aCuentasInput, calcularPago, validarPago, FilaPago, ModoPagoElegido } from './pago';
import styles from './OperacionFormLayout.module.css';
import { stockClient } from '../../../../../lib/api/stock.client';
import Button from '../../../../../components/ui/Button/Button';
import { useCotizacionSucursal } from '../../../../../lib/hooks/useCotizacionSucursal';

export default function VentaForm({ edicion }: { edicion?: EdicionOperacion }) {
  const { sucursales } = useSucursales();
  const { submitting, error, crear } = useOperacionCrear(edicion);
  const anterior = edicion?.operacion;
  const [presupuesto, setPresupuesto] = useState(false);
  const [modoEntrega, setModoEntrega] = useState<ModoEntregaVenta>(edicion ? 'pendiente' : 'completa');
  const soloGuardar = presupuesto || Boolean(edicion && !edicion.convertir);
  const etiquetaAccion = edicion?.convertir ? 'Convertir en venta'
    : soloGuardar ? (presupuesto ? 'Guardar presupuesto' : 'Guardar cambios') : 'Registrar venta';
  const [versionCatalogo, setVersionCatalogo] = useState<string | undefined>(undefined);
  const [errorEvaluacion, setErrorEvaluacion] = useState<string | null>(null);
  const [evaluando, setEvaluando] = useState(false);
  const [sucursalElegida, setSucursalElegida] = useState(anterior?.sucursalId ?? '');
  const [clienteId, setClienteId] = useState(anterior?.clienteId ?? '');
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [evaluacionDescuentos, setEvaluacionDescuentos] = useState<EvaluacionOperacionResultado | null>(null);
  const [numeroComprobante, setNumeroComprobante] = useState(anterior?.numeroComprobante ?? '');
  const [descuentoArs, setDescuentoArs] = useState(anterior?.descuento?.toString() ?? '');
  const [items, setItems] = useState<OperacionItemInput[]>(() => anterior?.items.map((item) => ({
    productoSucursalId: item.productoSucursalId ?? '', productoNombre: item.productoNombre,
    cantidad: item.cantidad, precioUnitArs: item.precioUnitario,
    alicuotaIva: item.alicuotaIva, ivaArs: item.iva,
  })) ?? [
    { productoSucursalId: '', cantidad: 1 },
  ]);
  const [modoPago, setModoPago] = useState<ModoPagoElegido>(edicion ? 'pendiente' : 'unica');
  const [filasPago, setFilasPago] = useState<FilaPago[]>([]);
  const [tasas, setTasas] = useState<Map<string, number>>(new Map());
  const [margenInvalido, setMargenInvalido] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const handleTasasChange = useCallback((t: Map<string, number>) => setTasas(t), []);
  const handleMargenInvalidoChange = useCallback((v: boolean) => setMargenInvalido(v), []);

  // Carga de clientes para selector
  useEffect(() => {
    clienteClient
      .obtenerTodos({ operativo: true })
      .then((data) => setClientes(data))
      .catch((err) => {
        console.warn('[VentaForm] No se pudieron cargar los clientes:', err);
        setClientes([]);
      });
  }, []);

  // Si hay sucursales disponibles, se selecciona la primera por defecto.
  const sucursalId = sucursalElegida || (sucursales.length > 0 ? sucursales[0].id : '');
  const clientesSucursal = useMemo(() => {
    if (!sucursalId) return [];
    return clientes.filter(
      (c) => !c.sucursales || c.sucursales.length === 0 || c.sucursales.some((s) => s.id === sucursalId)
    );
  }, [clientes, sucursalId]);

  useEffect(() => {
    if (!edicion && clienteId && clientes.length > 0 && !clientesSucursal.some((c) => c.id === clienteId)) {
      setClienteId('');
    }
  }, [clienteId, clientes.length, clientesSucursal, edicion]);
  const { datos: cotizacion, recargar: recargarCotizacion, cargando: cargandoCotizacion } = useCotizacionSucursal(sucursalId);
  const cotizacionCambio = versionCatalogo !== undefined && cotizacion != null && versionCatalogo !== cotizacion.cotizacion_version;

  // Evaluación centralizada de descuentos y margen de ganancia
  useEffect(() => {
    if (!sucursalId) {
      setEvaluacionDescuentos(null);
      return;
    }

    const itemsValidos = items
      .filter((it) => Boolean(it.productoSucursalId))
      .map((it) => ({
        productoSucursalId: it.productoSucursalId,
        cantidad: it.cantidad || 1,
        precioManual: clienteId ? undefined : it.precioUnitArs,
      }));

    if (itemsValidos.length === 0) {
      setEvaluacionDescuentos(null);
      return;
    }

    let activo = true;
    setEvaluando(true);
    const timer = setTimeout(() => {
      descuentoEngineClient
        .evaluarOperacion(sucursalId, itemsValidos, clienteId || null, versionCatalogo ?? items.find(it => it.cotizacionVersionCatalogo)?.cotizacionVersionCatalogo, true)
        .then((res) => {
          if (activo) {
            setEvaluacionDescuentos(res);
            setErrorEvaluacion(null);
            setVersionCatalogo(res.contexto_monetario?.cotizacion_version);
          }
        })
        .catch((err) => {
          if (activo) { setErrorEvaluacion(err instanceof Error ? err.message : 'No se pudo evaluar los precios.'); void recargarCotizacion(); }
          console.warn('[VentaForm] Error evaluando descuentos centralizados:', err);
        }).finally(() => { if (activo) setEvaluando(false); });
    }, 150);

    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [sucursalId, clienteId, items, versionCatalogo, recargarCotizacion]);

  // Actualiza margenInvalido según el análisis centralizado
  useEffect(() => {
    if (evaluacionDescuentos?.resumen) {
      setMargenInvalido(
        evaluacionDescuentos.resumen.hayMargenPerforado ||
        evaluacionDescuentos.resumen.hayVentaEnPerdida
      );
    }
  }, [evaluacionDescuentos]);

  const itemsConPrecio = useMemo(() => {
    if (!clienteId || evaluacionDescuentos?.cliente?.id !== clienteId) return items;
    const precios = new Map(evaluacionDescuentos.items.map((fila) => [fila.productoSucursalId, fila.precioFinal]));
    return items.map((item) => ({ ...item, precioUnitArs: precios.get(item.productoSucursalId) ?? item.precioUnitArs }));
  }, [clienteId, evaluacionDescuentos, items]);

  const analisisMargenItems = useMemo(() => {
    if (!evaluacionDescuentos?.items) return undefined;
    return items.map((it) => {
      if (!it.productoSucursalId) return null;
      const match = evaluacionDescuentos.items.find(
        (e) => e.productoSucursalId === it.productoSucursalId
      );
      return match ? match.analisisMargen : null;
    });
  }, [items, evaluacionDescuentos]);

  const subtotal = useMemo(
    () => itemsConPrecio.reduce((sum, item) => sum + importeItem(item, 'venta'), 0),
    [itemsConPrecio]
  );

  const descuentoNumero = Number(descuentoArs);
  const descuentoValido = descuentoArs === '' || Number.isFinite(descuentoNumero);
  const descuento = descuentoArs === '' || !descuentoValido ? 0 : descuentoNumero;

  // Base sobre la que se reparte entre cuentas: lo vendido menos el descuento.
  const mercaderia = subtotal - descuento;

  const pago = useMemo(
    () => calcularPago(mercaderia, filasPago, tasas, modoPago),
    [mercaderia, filasPago, tasas, modoPago]
  );
  const registrarFinanzasAhora = !soloGuardar && modoPago !== 'pendiente';
  const totalOperacion = registrarFinanzasAhora ? pago.total : mercaderia;

  // Sin un producto con importe cargado no hay monto que repartir entre cuentas.
  const hayProductos = itemsConPrecio.some(
    (item) => item.productoSucursalId && (item.cantidad || 0) > 0 && (item.precioUnitArs ?? 0) > 0
  );

  const cantidadesEntrega = items.map((item) => {
    if (soloGuardar || modoEntrega === 'pendiente') return 0;
    return modoEntrega === 'completa' ? item.cantidad : item.cantidadImpactadaStock ?? item.cantidad;
  });

  const sucursalNombre = sucursales.find((s) => s.id === sucursalId)?.nombre;

  /** Limpia el error de un campo apenas el usuario lo edita. */
  const limpiarError = useCallback((campo: string) => {
    setErrores((prev) => {
      if (!(campo in prev)) return prev;
      const resto = { ...prev };
      delete resto[campo];
      return resto;
    });
  }, []);

  const validar = (): Record<string, string> => {
    const nuevos: Record<string, string> = {};
    if (!cotizacion || cargandoCotizacion || cotizacionCambio || errorEvaluacion || evaluando || versionCatalogo === undefined) {
      nuevos.cotizacion = errorEvaluacion ?? 'Esperá a que se cargue y evalúe la cotización efectiva de la sucursal antes de confirmar.';
    }

    if (!sucursalId) nuevos.sucursalId = 'Elegí una sucursal.';

    if (!descuentoValido) {
      nuevos.descuentoArs = 'Ingresá un número válido.';
    } else if (descuento < 0) {
      nuevos.descuentoArs = 'El descuento no puede ser negativo.';
    } else if (descuento > subtotal) {
      nuevos.descuentoArs = 'El descuento no puede superar el subtotal.';
    }

    if (items.length === 0) {
      nuevos.items = 'Agregá al menos un producto.';
    } else {
      itemsConPrecio.forEach((item, i) => {
        if (!item.productoSucursalId) nuevos[`items.${i}.producto`] = 'Elegí un producto.';
        if (!Number.isInteger(item.cantidad) || item.cantidad <= 0) {
          nuevos[`items.${i}.cantidad`] = 'Ingresá un entero mayor a 0.';
        }
        const cantidadImpactada = cantidadesEntrega[i];
        if (!soloGuardar && modoEntrega === 'porProducto'
          && (!Number.isInteger(cantidadImpactada) || cantidadImpactada < 0 || cantidadImpactada > item.cantidad)) {
          nuevos[`items.${i}.impactoStock`] = 'Debe ser un entero entre 0 y la cantidad.';
        }
        if (item.precioUnitArs === undefined || item.precioUnitArs <= 0) {
          nuevos[`items.${i}.unitario`] = 'Tiene que ser mayor a 0.';
        }
      });
    }

    if (margenInvalido) {
      nuevos.margen =
        'Hay productos por debajo del margen mínimo configurado. Corregí los precios marcados para continuar.';
    }

    if (registrarFinanzasAhora) {
      validarPago({
        mercaderia,
        modo: modoPago,
        filas: filasPago,
        resultado: pago,
        politicaExceso: 'limitar',
      }).forEach((e) => {
        nuevos[e.campo] = e.mensaje;
      });
    }

    return nuevos;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    // El botón siempre está habilitado: al tocarlo se muestra lo que falta.
    const nuevos = validar();
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    await crear({
      tipo: 'venta',
      ...(presupuesto ? { esPresupuesto: true } : {}),
      sucursalId,
      cotizacionVersionCatalogo: versionCatalogo,
      registrarFinanzasAhora,
      modoReparto: 'monto',
      items: itemsConPrecio.map((item, i) => ({ ...item, cantidadImpactadaStock: cantidadesEntrega[i] })),
      cuentas: registrarFinanzasAhora ? aCuentasInput(pago) : [],
      venta: {
        clienteId: clienteId || undefined,
        numeroComprobante: numeroComprobante.trim() || undefined,
        subtotalArs: subtotal,
        descuentoArs: descuento > 0 ? descuento : undefined,
        totalArs: totalOperacion,
      },
    });
  };

  return (
    <OperacionFormLayout
      titulo={anterior ? `${edicion?.convertir ? "Convertir" : "Editar"} ${anterior.numero ?? "venta"}` : "Nueva venta"}
      error={error}
      total={totalOperacion}
      etiquetaTotal="Total a cobrar"
      etiquetaAccion={etiquetaAccion}
      submitting={submitting}
      onSubmit={handleSubmit}
      cabecera={
        <>
          {(cotizacionCambio || errorEvaluacion) && <div role="alert" style={{ gridColumn: '1 / -1' }}>
            <p>{errorEvaluacion ?? 'Cambió la cotización del catálogo. Los importes cargados se conservaron.'}</p>
            <Button type="button" variant="secondary" onClick={async () => {
              try {
                const actual = await recargarCotizacion();
                if (!actual) return;
                const stock = await stockClient.obtenerTodos({ operativo: true });
                const precios = new Map(stock.filter(p => p.sucursalId === sucursalId && p.contextoMonetario?.cotizacion_version === actual.cotizacion_version).map(p => [p.id, p]));
                const idsSeleccionados = items.map(item => item.productoSucursalId).filter(Boolean);
                if (idsSeleccionados.some(id => !precios.has(id))) throw new Error('El catálogo cambió mientras se actualizaban los precios. Volvé a intentarlo.');
                setItems(prev => prev.map(item => ({ ...item, precioUnitArs: precios.get(item.productoSucursalId)?.precioVentaArs ?? item.precioUnitArs, cotizacionVersionCatalogo: actual.cotizacion_version })));
                setVersionCatalogo(actual.cotizacion_version); setErrorEvaluacion(null);
              } catch (err) { setErrorEvaluacion(err instanceof Error ? err.message : 'No se pudieron actualizar los precios.'); }
            }}>Actualizar precios de catálogo y revisar</Button>
            <p>Esta acción reemplaza los unitarios cargados con los precios actuales de sucursal. Revisalos antes de registrar.</p>
          </div>}
          {errores.cotizacion && <p className={styles.campoAncho} role="alert">{errores.cotizacion}</p>}
          <div className={styles.cabeceraVenta}>
            <div className={styles.camposVenta}>
              <div>
                <Select
                  id="sucursal"
                  disabled={Boolean(edicion)}
                  label="Sucursal"
                  aria-required="true"
                  value={sucursalId}
                  onChange={(e) => {
                    limpiarError('sucursalId');
                    setSucursalElegida(e.target.value);
                  }}
                >
                  <option value="">Seleccionar sucursal</option>
                  {sucursales.map((s) => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </Select>
                {errores.sucursalId && <span className={styles.errorCampo}>{errores.sucursalId}</span>}
              </div>

              <div>
                <Select
                  id="cliente"
                  label="Cliente (opcional)"
                  value={clienteId}
                  onChange={(e) => {
                    if (clienteId && !e.target.value) {
                      void stockClient.obtenerTodos({ operativo: true, sucursalId }).then((stock) => {
                        const precios = new Map(stock.map((fila) => [fila.id, fila.precioVentaArs]));
                        setItems((actual) => actual.map((item) => ({ ...item, precioUnitArs: precios.get(item.productoSucursalId) ?? undefined })));
                  }).catch(() => setErrorEvaluacion('No se pudo recargar el precio base de los productos.'));
                    }
                    setClienteId(e.target.value);
                  }}
                >
                  <option value="">Consumidor Final (Sin cliente)</option>
                  {clientesSucursal.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razonSocial ? `${c.razonSocial} (${c.nombre})` : c.nombre}
                      {c.descuentoPorcentaje ? ` [${formatPorcentaje(c.descuentoPorcentaje)} desc.]` : ''}
                    </option>
                  ))}
                </Select>
                {evaluacionDescuentos?.cliente && (
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.3rem' }}>
                    {evaluacionDescuentos.cliente.regionNombre && (
                      <span style={{ fontSize: '0.72rem', background: 'rgba(99, 102, 241, 0.08)', color: '#4338ca', padding: '0.12rem 0.45rem', borderRadius: '4px', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                        📍 Región: {evaluacionDescuentos.cliente.regionNombre} (-{formatPorcentaje(evaluacionDescuentos.cliente.regionDescuento ?? 0)})
                      </span>
                    )}
                    {evaluacionDescuentos.cliente.descuentoHabitual != null && evaluacionDescuentos.cliente.descuentoHabitual > 0 && (
                      <span style={{ fontSize: '0.72rem', background: 'rgba(16, 185, 129, 0.08)', color: '#047857', padding: '0.12rem 0.45rem', borderRadius: '4px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                        ⭐ Habitual: -{formatPorcentaje(evaluacionDescuentos.cliente.descuentoHabitual)}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <Input
                label={<>N.º de comprobante <span className={styles.campoOpcional}>(opcional)</span></>}
                value={numeroComprobante}
                onChange={(e) => setNumeroComprobante(e.target.value)}
              />

              <div>
                <Input
                  label={<>Descuento ($) <span className={styles.campoOpcional}>(opcional)</span></>}
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={descuentoArs}
                  onChange={(e) => {
                    limpiarError('descuentoArs');
                    setDescuentoArs(e.target.value);
                  }}
                />
                {errores.descuentoArs && <span className={styles.errorCampo}>{errores.descuentoArs}</span>}
              </div>
              {!edicion && (
                <label className={styles.switchPresupuesto}>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={presupuesto}
                    onChange={(e) => setPresupuesto(e.target.checked)}
                  />
                  <span>Presupuesto</span>
                </label>
              )}
            </div>
          </div>
        </>
      }
      resumen={
        <>
          <ResumenOperacion
            mercaderia={subtotal}
            recargos={pago.recargos}
            total={totalOperacion}
            etiquetaTotal="Total a cobrar"
            lineasExtra={descuento > 0 ? [{ etiqueta: 'Descuento adicional', valor: descuento, negativo: true }] : []}
            etiquetaAccion={etiquetaAccion}
            submitting={submitting}
          />
          {evaluacionDescuentos?.resumen.gananciaTotalEstimada != null && (
            <div
              style={{
                marginTop: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                <span>Ganancia estimada:</span>
                <strong style={{ color: evaluacionDescuentos.resumen.gananciaTotalEstimada >= 0 ? '#16a34a' : '#dc2626' }}>
                  {formatARS(evaluacionDescuentos.resumen.gananciaTotalEstimada)}
                </strong>
              </div>
              {evaluacionDescuentos.resumen.margenEfectivoPromedio != null && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                  <span>Margen prom. efectivo:</span>
                  <strong style={{ color: evaluacionDescuentos.resumen.margenEfectivoPromedio >= 0 ? '#16a34a' : '#dc2626' }}>
                    +{formatPorcentaje(evaluacionDescuentos.resumen.margenEfectivoPromedio)}
                  </strong>
                </div>
              )}
            </div>
          )}
        </>
      }
    >
      <div>
        {/* Banner: Tope de margen aplicado */}
        {evaluacionDescuentos?.resumen.hayTopeAplicado && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.6rem 0.85rem',
              marginBottom: '0.75rem',
              borderRadius: '8px',
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              color: '#b45309',
              fontSize: '0.84rem',
            }}
          >
            <span>🛡️</span>
            <span>
              <strong>Tope de margen aplicado:</strong> Uno o más productos alcanzaron el precio mínimo permitido (costo + margen). Los descuentos se limitaron para proteger la rentabilidad.
            </span>
          </div>
        )}

        {/* Banner: Margen perforado o venta en pérdida */}
        {(evaluacionDescuentos?.resumen.hayMargenPerforado || evaluacionDescuentos?.resumen.hayVentaEnPerdida) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.6rem 0.85rem',
              marginBottom: '0.75rem',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#b91c1c',
              fontSize: '0.84rem',
            }}
          >
            <span>🚨</span>
            <span>
              <strong>Margen no alcanzado:</strong> Hay productos por debajo del margen mínimo permitido o a pérdida. Ajustá los precios unitarios para continuar.
            </span>
          </div>
        )}

        <ItemsEditor
          sucursalId={sucursalId}
          items={itemsConPrecio}
          precioSoloLectura={Boolean(clienteId)}
          cantidadesEntrega={cantidadesEntrega}
          onChange={setItems}
          modo="venta"
          onMargenInvalidoChange={handleMargenInvalidoChange}
          errores={errores}
          onCampoEditado={limpiarError}
          analisisMargenItems={analisisMargenItems}
        />
        {errores.items && <span className={styles.errorCampo}>{errores.items}</span>}
        {errores.margen && <div className={styles.errorBanner}>{errores.margen}</div>}
      </div>

      {!soloGuardar && <EntregaVentaEditor
        items={items}
        sucursalNombre={sucursalNombre}
        modo={modoEntrega}
        errores={errores}
        onModoChange={setModoEntrega}
        onCantidadChange={(indice, cantidadImpactadaStock) => {
          limpiarError(`items.${indice}.impactoStock`);
          setItems((actuales) => actuales.map((item, i) =>
            i === indice ? { ...item, cantidadImpactadaStock } : item
          ));
        }}
      />}

      {!soloGuardar && <PagoEditor
        mercaderia={mercaderia}
        modo={modoPago}
        onModoChange={setModoPago}
        filas={filasPago}
        onFilasChange={setFilasPago}
        onTasasChange={handleTasasChange}
        errores={errores}
        onCampoEditado={limpiarError}
        etiquetaAccion="cobrar"
        etiquetaDebita="Acredita"
        etiquetaPendiente="No cobrar ahora"
        detallePendiente="La venta queda pendiente de cobro."
        habilitado={hayProductos}
        politicaExceso="limitar"
      />}
    </OperacionFormLayout>
  );
}
