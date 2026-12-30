'use client';

import { useEffect, useMemo, useState } from 'react';
import { Package, Trash2 } from 'lucide-react';
import { ClienteDescuentoProducto } from '../../../../../lib/types/Region';
import { Producto } from '../../../../../lib/types/Producto';
import { productoClient } from '../../../../../lib/api/producto.client';
import { clienteDescuentoClient } from '../../../../../lib/api/cliente-descuento.client';
import { formatARS, formatPorcentaje } from '../../../../../lib/utils/formatters';
import { nombreNivel, ordenarAportes } from '../../../../../lib/utils/niveles-descuento';
import { useToast } from '../../../../../context/ToastContext';
import BotonConMotivo, { SIN_CAMBIOS } from '../../../../../components/ui/Button/BotonConMotivo';
import Combobox from '../../../../../components/ui/Combobox/Combobox';
import ConfirmActionModal from '../../../../../components/ui/ConfirmActionModal/ConfirmActionModal';
import InputPorcentaje, { validarPorcentaje } from '../../../../../components/ui/InputPorcentaje/InputPorcentaje';
import { ListaPreciosClienteEstado } from '../ListaPreciosCliente/useListaPreciosCliente';
import { simularPrecio } from '../ListaPreciosCliente/simularPrecio';
import PorcentajeEditable from './PorcentajeEditable';
import styles from './ClienteDescuentos.module.css';

interface Props {
  clienteId: string;
  productos: ClienteDescuentoProducto[];
  lista: ListaPreciosClienteEstado;
  onChanged: () => Promise<void> | void;
}

export default function DescuentoProductoEditor({ clienteId, productos, lista, onChanged }: Props) {
  const { showSuccess, showError } = useToast();
  const [catalogo, setCatalogo] = useState<Producto[]>([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true);
  const [productoId, setProductoId] = useState('');
  const [porcentaje, setPorcentaje] = useState('');
  const [precioFinalInput, setPrecioFinalInput] = useState('');
  const [errorPrecioFinal, setErrorPrecioFinal] = useState<string | null>(null);
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aQuitar, setAQuitar] = useState<ClienteDescuentoProducto | null>(null);
  const [quitando, setQuitando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    productoClient.obtenerTodos({ operativo: true })
      .then(data => { if (!cancelado) setCatalogo(data); })
      .catch(() => { if (!cancelado) showError('No se pudo cargar el catálogo de productos.'); })
      .finally(() => { if (!cancelado) setCargandoCatalogo(false); });
    return () => { cancelado = true; };
  }, [showError]);

  const itemPorProducto = useMemo(() => new Map(lista.items.map(i => [i.productoId, i])), [lista.items]);
  const sucursalNombre = lista.datos?.sucursal.nombre ?? 'este punto de venta';

  const opciones = useMemo(() => catalogo.map(p => {
    const precio = itemPorProducto.get(p.id)?.precioListaArs;
    return { value: p.id, label: [p.codigo, p.nombre, p.marca, precio != null ? formatARS(precio) : null].filter(Boolean).join(' · ') };
  }), [catalogo, itemPorProducto]);

  const { valor, error } = validarPorcentaje(porcentaje);
  const item = productoId ? itemPorProducto.get(productoId) : undefined;
  const existente = productos.find(p => p.productoId === productoId);
  const sinProducto = item ? simularPrecio(item, { 'producto-cliente': null }) : null;
  const basePrecioFinal = item ? simularPrecio(item, { 'producto-cliente': 0 }) : null;
  const otrosAportes = useMemo(
    () => item
      ? ordenarAportes((item.descuentosAportes ?? []).filter((a) => a.nivel !== 'producto-cliente' && Number(a.porcentaje) > 0))
      : [],
    [item]
  );
  const vistaPrevia = item && valor != null ? simularPrecio(item, { 'producto-cliente': valor }) : null;
  const targetPrecioFinal = precioFinalInput.trim() === '' ? null : Number(precioFinalInput.trim().replace(',', '.'));
  const diferenciaRedondeo =
    item &&
    vistaPrevia &&
    valor != null &&
    !vistaPrevia.debajoDelMargen &&
    targetPrecioFinal != null &&
    Number.isFinite(targetPrecioFinal) &&
    Math.abs(vistaPrevia.precioFinal - targetPrecioFinal) >= 0.01
      ? targetPrecioFinal
      : null;
  let motivoAsignar: string | undefined;
  if (cargandoCatalogo) motivoAsignar = 'Cargando los productos…';
  else if (!productoId) motivoAsignar = opciones.length ? 'Elegí un producto.' : 'No hay productos disponibles.';
  else if (errorPrecioFinal) motivoAsignar = errorPrecioFinal;
  else if (valor == null) motivoAsignar = error ?? 'Ingresá el descuento.';
  else if (existente && valor === Number(existente.porcentaje)) motivoAsignar = SIN_CAMBIOS;

  const limpiar = () => {
    setProductoId('');
    setPorcentaje('');
    setPrecioFinalInput('');
    setErrorPrecioFinal(null);
    setNota('');
  };

  const onChangeProducto = (nuevoId: string) => {
    setProductoId(nuevoId);
    setErrorPrecioFinal(null);
    const nuevoItem = nuevoId ? itemPorProducto.get(nuevoId) : undefined;
    if (nuevoItem && valor != null) {
      const sim = simularPrecio(nuevoItem, { 'producto-cliente': valor });
      setPrecioFinalInput(String(Math.round(sim.precioFinal * 100) / 100));
    } else {
      setPrecioFinalInput('');
    }
  };

  const onChangePorcentaje = (nuevo: string) => {
    setPorcentaje(nuevo);
    setErrorPrecioFinal(null);
    const { valor: v } = validarPorcentaje(nuevo);
    if (item && v != null) {
      const sim = simularPrecio(item, { 'producto-cliente': v });
      setPrecioFinalInput(String(Math.round(sim.precioFinal * 100) / 100));
    } else if (nuevo.trim() === '') {
      setPrecioFinalInput('');
    }
  };

  const onChangePrecioFinal = (raw: string) => {
    const limpio = raw.replace(/[^0-9.,]/g, '');
    setPrecioFinalInput(limpio);
    const texto = limpio.trim().replace(',', '.');
    if (texto === '') {
      setErrorPrecioFinal(null);
      setPorcentaje('');
      return;
    }
    const target = Number(texto);
    if (!Number.isFinite(target)) {
      setErrorPrecioFinal('Escribí solo números.');
      return;
    }
    if (target < 0) {
      setErrorPrecioFinal('El precio no puede ser negativo.');
      return;
    }
    if (!item || !basePrecioFinal || basePrecioFinal.precioFinal <= 0) return;
    if (target >= basePrecioFinal.precioFinal) {
      setErrorPrecioFinal(
        sinProducto && basePrecioFinal.precioFinal > sinProducto.precioFinal
          ? `Debe ser menor a ${formatARS(basePrecioFinal.precioFinal)} (el descuento por producto reemplaza al general).`
          : 'Debe ser menor al precio actual.'
      );
      setPorcentaje('0');
      return;
    }
    const descuentoCalculado = Math.round((1 - target / basePrecioFinal.precioFinal) * 10000) / 100;
    if (descuentoCalculado <= 0) {
      setErrorPrecioFinal('El descuento tiene que ser mayor a 0%.');
      setPorcentaje('0');
      return;
    }
    if (descuentoCalculado > 100) {
      setErrorPrecioFinal('El descuento no puede superar el 100%.');
      setPorcentaje('100');
      return;
    }
    setErrorPrecioFinal(null);
    setPorcentaje(String(descuentoCalculado));
  };

  const asignar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando || motivoAsignar || valor == null) return;
    setGuardando(true);
    try {
      await clienteDescuentoClient.asignarProducto(clienteId, { producto_id: productoId, porcentaje: valor, nota: nota.trim() || existente?.nota || undefined });
      showSuccess(existente ? 'Descuento reemplazado' : 'Descuento asignado');
      limpiar();
      await onChanged();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo asignar el descuento.');
    } finally {
      setGuardando(false);
    }
  };

  const cambiarPorcentaje = async (p: ClienteDescuentoProducto, nuevo: number) => {
    try {
      await clienteDescuentoClient.asignarProducto(clienteId, { producto_id: p.productoId, porcentaje: nuevo, nota: p.nota ?? undefined });
      showSuccess('Descuento actualizado');
      await onChanged();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo actualizar el descuento.');
      throw err;
    }
  };

  const quitar = async () => {
    if (!aQuitar) return;
    setQuitando(true);
    try {
      await clienteDescuentoClient.quitarProducto(clienteId, aQuitar.id);
      showSuccess('Descuento quitado');
      setAQuitar(null);
      await onChanged();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo quitar el descuento.');
    } finally {
      setQuitando(false);
    }
  };

  const itemAQuitar = aQuitar ? itemPorProducto.get(aQuitar.productoId) : undefined;
  const precioSinDescuento = itemAQuitar ? simularPrecio(itemAQuitar, { 'producto-cliente': null }).precioFinal : null;

  return (
    <div className={styles.nivel}>
      <form onSubmit={asignar} className={styles.formulario}>
        <div className={styles.formGridProducto}>
          <div className={styles.campoAncho}>
            <Combobox
              label="Producto"
              required
              options={opciones}
              value={productoId}
              onChange={onChangeProducto}
              placeholder={cargandoCatalogo ? 'Cargando productos…' : 'Buscá por código, nombre o marca'}
              disabled={cargandoCatalogo || guardando}
              loading={cargandoCatalogo}
            />
          </div>
          <InputPorcentaje id="descuento-producto" label="Descuento" aria-required="true" placeholder="Ej: 15" value={porcentaje} onChange={onChangePorcentaje} error={error} disabled={guardando} />
          <div className={styles.campo}>
            <label htmlFor="precio-final-producto" className={styles.campoLabel}>Precio final</label>
            <div className={styles.precioInputControl}>
              <span className={styles.precioPrefijo} aria-hidden="true">$</span>
              <input
                id="precio-final-producto"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className={`${styles.input} ${errorPrecioFinal ? styles.inputConError : ''}`}
                placeholder={sinProducto ? String(Math.round(sinProducto.precioFinal * 100) / 100) : '—'}
                value={precioFinalInput}
                onChange={(e) => onChangePrecioFinal(e.target.value)}
                disabled={guardando || !item}
                aria-invalid={Boolean(errorPrecioFinal)}
              />
            </div>
            {errorPrecioFinal && <span className={styles.campoError} role="alert">{errorPrecioFinal}</span>}
          </div>
          <label className={styles.campo}>
            <span className={styles.campoLabel}>Nota (opcional)</span>
            <input className={styles.input} placeholder="Ej: Licitación municipal" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} disabled={guardando} />
          </label>
          <BotonConMotivo nativo type="submit" className={styles.btnAsignar} disabled={guardando} motivo={motivoAsignar}>
            {guardando ? 'Guardando…' : existente ? 'Reemplazar' : 'Asignar'}
          </BotonConMotivo>
        </div>

        {productoId && (
          <div className={styles.contexto} aria-live="polite">
            {existente && (
              <p className={styles.avisoReemplazo}>
                Este producto ya tiene {formatPorcentaje(Number(existente.porcentaje))} por producto. Si asignás otro valor, se reemplaza.
              </p>
            )}
            {item && sinProducto ? (
              <>
                {otrosAportes.length > 0 ? (
                  <ul className={styles.desgloseLista}>
                    {otrosAportes.map((aporte) => (
                      <li key={aporte.nivel}>
                        {nombreNivel(aporte.nivel)}: <strong>{formatPorcentaje(aporte.porcentaje)}</strong>
                      </li>
                    ))}
                    <li className={styles.desgloseTotal}>
                      <span>Total: <strong>{formatPorcentaje(sinProducto.descuentoTotal)}</strong></span>
                      <span>Precio actual: <strong>{formatARS(sinProducto.precioFinal)}</strong></span>
                    </li>
                  </ul>
                ) : (
                  <p>
                    Sin otros descuentos · Precio actual: <strong>{formatARS(sinProducto.precioFinal)}</strong>
                  </p>
                )}
                {vistaPrevia && valor != null && (
                  <p className={styles.vistaPrevia}>
                    Con <strong>{formatPorcentaje(valor)}</strong> de descuento al producto, el precio final queda en{' '}
                    <strong>{formatARS(vistaPrevia.precioFinal)}</strong> (<strong>{formatPorcentaje(vistaPrevia.descuentoTotal)}</strong> total)
                  </p>
                )}
                {diferenciaRedondeo != null && (
                  <p className={styles.muted}>
                    El descuento admite hasta 2 decimales, por eso no da {formatARS(diferenciaRedondeo)} exactos.
                  </p>
                )}
                {(vistaPrevia?.debajoDelMargen || sinProducto.debajoDelMargen) && (
                  <p className={styles.avisoMargen}>
                    El margen mínimo asignado{item.margenMinimo != null ? ` (${formatPorcentaje(Number(item.margenMinimo))})` : ''} no permite bajar de{' '}
                    <strong>{formatARS(vistaPrevia?.precioMinimo ?? sinProducto.precioMinimo)}</strong>; se cobrará el precio mínimo permitido.
                  </p>
                )}
              </>
            ) : !lista.disponible ? (
              <p className={styles.muted}>La lista de precios no está disponible; el descuento se conserva, pero no se puede simular su efecto.</p>
            ) : (
              <p className={styles.muted}>Este producto no se vende en {sucursalNombre}: no se puede mostrar cómo queda el precio acá.</p>
            )}
          </div>
        )}
      </form>

      {productos.length === 0 ? (
        <div className={styles.vacio}>
          <Package size={28} aria-hidden />
          <p>Este cliente todavía no tiene descuentos por producto. Usalo para licitaciones o acuerdos especiales.</p>
        </div>
      ) : (
        <div className={styles.tablaScroll}>
          <table className={styles.tabla}>
            <thead>
              <tr>
                <th>Producto</th>
                <th className={styles.num}>Descuento propio</th>
                <th className={styles.num} title={`Con todos los descuentos del cliente, en ${sucursalNombre}`}>Descuento total</th>
                <th className={styles.num} title={`Precio en ${sucursalNombre}`}>Precio final</th>
                <th>Nota</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {productos.map(p => {
                const fila = itemPorProducto.get(p.productoId);
                return (
                  <tr key={p.id}>
                    <td>
                      <div className={styles.nombre}>{p.productoNombre}</div>
                      <div className={styles.secundario}>{p.productoCodigo}</div>
                    </td>
                    <td className={styles.num}>
                      <PorcentajeEditable id={`pct-${p.id}`} valor={Number(p.porcentaje)} etiqueta={`descuento de ${p.productoNombre}`} onGuardar={(n) => cambiarPorcentaje(p, n)} />
                    </td>
                    <td className={styles.num}>{fila ? formatPorcentaje(fila.descuentoTotalPorcentaje) : <span className={styles.muted}>—</span>}</td>
                    <td className={`${styles.num} ${styles.precio}`}>
                      {fila ? formatARS(fila.precioFinalArs) : <span className={styles.muted} title={lista.disponible ? `No se vende en ${sucursalNombre}` : 'La lista de precios no está disponible'}>No disponible</span>}
                    </td>
                    <td className={styles.nota}>{p.nota || <span className={styles.muted}>—</span>}</td>
                    <td className={styles.acciones}>
                      <button type="button" className={styles.btnQuitar} onClick={() => setAQuitar(p)}><Trash2 size={14} aria-hidden="true" />Quitar</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {aQuitar && (
        <ConfirmActionModal
          title="Quitar descuento"
          description={`¿Quitar el descuento de ${aQuitar.productoNombre}?${precioSinDescuento != null ? ` El precio vuelve a ${formatARS(precioSinDescuento)}.` : ''}`}
          confirmLabel="Quitar"
          isConfirming={quitando}
          onConfirm={quitar}
          onClose={() => setAQuitar(null)}
        />
      )}
    </div>
  );
}
