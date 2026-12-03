'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Input from '../../../../../components/ui/Input/Input';
import Select from '../../../../../components/ui/Select/Select';
import { useSucursales } from '../../../../../context/SucursalContext';
import { OperacionItemInput } from '../../../../../lib/types/OperacionCrear';
import { operacionesClient } from '../../../../../lib/api/operaciones.client';
import { pedidoReposicionClient } from '../../../../../lib/api/pedido-reposicion.client';
import { stockClient } from '../../../../../lib/api/stock.client';
import type { PedidoReposicionDetalle } from '../../../../../lib/types/PedidoReposicion';
import { useOperacionCrear, type EdicionOperacion } from '../../_hooks/useOperacionCrear';
import ItemsEditor from './ItemsEditor';
import PagoEditor from './PagoEditor';
import ResumenOperacion from './ResumenOperacion';
import OperacionFormLayout from './OperacionFormLayout';
import { aCuentasInput, calcularPago, validarPago, FilaPago, ModoPagoElegido } from './pago';
import styles from './OperacionFormLayout.module.css';

export default function TrasladoForm({ edicion, pedidoId }: { edicion?: EdicionOperacion; pedidoId?: string }) {
  const { sucursales } = useSucursales();
  const { submitting, error, crear } = useOperacionCrear(edicion);
  const anterior = edicion?.operacion;
  const [destinos, setDestinos] = useState<Array<{ id: string; nombre: string }>>([]);
  const [pedido, setPedido] = useState<PedidoReposicionDetalle>();
  const [errorDatos, setErrorDatos] = useState<string>();
  const [errorProductos, setErrorProductos] = useState<string>();
  const etiquetaAccion = edicion ? 'Guardar cambios' : 'Registrar traslado';

  const [sucursalElegida, setSucursalElegida] = useState(anterior?.sucursalId ?? '');
  const [destinoElegido, setSucursalDestinoId] = useState(anterior?.sucursalDestinoId ?? '');
  const sucursalDestinoId = pedido?.sucursalId ?? destinoElegido;
  const [costoFleteArs, setCostoFleteArs] = useState(anterior?.costoFlete?.toString() ?? '');
  const [items, setItems] = useState<OperacionItemInput[]>(() => anterior?.items.map((item) => ({
    productoSucursalId: item.productoSucursalId ?? '', cantidad: item.cantidad,
  })) ?? [{ productoSucursalId: '', cantidad: 1 }]);
  const [modoPago, setModoPago] = useState<ModoPagoElegido>((anterior?.fletePendiente?.length ?? 0) > 1 ? 'dividido' : 'unica');
  const [filasPago, setFilasPago] = useState<FilaPago[]>(() => anterior?.fletePendiente?.map((fila) => ({
    cuentaFinancieraId: fila.cuenta_financiera_id, baseArs: fila.base_ars,
  })) ?? []);
  const [tasas, setTasas] = useState<Map<string, number>>(new Map());
  const [errores, setErrores] = useState<Record<string, string>>({});

  const handleTasasChange = useCallback((t: Map<string, number>) => setTasas(t), []);

  // Si hay sucursales disponibles, se selecciona la primera por defecto.
  const sucursalId = sucursalElegida || sucursales.find((sucursal) => sucursal.activo && sucursal.id !== pedido?.sucursalId)?.id || '';

  useEffect(() => {
    let vigente = true;
    void operacionesClient.destinosTraslado().then((data) => { if (vigente) setDestinos(data); })
      .catch(() => { if (vigente) setErrorDatos('No se pudieron cargar las sucursales de destino.'); });
    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    if (!pedidoId) return;
    let vigente = true;
    void pedidoReposicionClient.obtenerPorId(pedidoId).then((data) => {
      if (!vigente) return;
      if (!data || !['pendiente', 'parcial'].includes(data.estado)) throw new Error('El pedido ya no está abierto.');
      setPedido(data);
    }).catch((cause: unknown) => {
      if (vigente) setErrorDatos(cause instanceof Error ? cause.message : 'No se pudo cargar el pedido.');
    });
    return () => { vigente = false; };
  }, [pedidoId]);

  useEffect(() => {
    if (!pedido || !sucursalId || sucursalId === pedido.sucursalId) return;
    let vigente = true;
    void stockClient.obtenerTodos({ sucursalId, operativo: true }).then((stock) => {
      if (!vigente) return;
      const productos = new Map(stock.map((fila) => [fila.productoId, fila.id]));
      const lineas = pedido.items.flatMap((fila) => {
        const cantidad = fila.cantidadPendiente ?? fila.cantidad;
        const productoSucursalId = productos.get(fila.productoId);
        return productoSucursalId && cantidad > 0 ? [{ productoSucursalId, cantidad }] : [];
      });
      setItems(lineas);
      setErrorProductos(lineas.length ? undefined : 'El origen no tiene productos habilitados de este pedido.');
    }).catch(() => { if (vigente) setErrorProductos('No se pudieron precargar los productos del origen.'); });
    return () => { vigente = false; };
  }, [pedido, sucursalId]);

  const fleteNumero = Number(costoFleteArs);
  const fleteValido = costoFleteArs === '' || Number.isFinite(fleteNumero);
  // Las cuentas solo intervienen si el traslado tiene costo de flete.
  const fleteArs = costoFleteArs === '' || !fleteValido ? 0 : fleteNumero;

  const pago = useMemo(
    () => calcularPago(fleteArs, filasPago, tasas, modoPago),
    [fleteArs, filasPago, tasas, modoPago]
  );

  const unidades = useMemo(
    () =>
      items
        .filter((item) => Boolean(item.productoSucursalId))
        .reduce((sum, item) => sum + (item.cantidad || 0), 0),
    [items]
  );

  const mismaSucursal = Boolean(sucursalId && sucursalDestinoId && sucursalId === sucursalDestinoId);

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

    if (!sucursalId) nuevos.sucursalId = 'Elegí una sucursal de origen.';
    if (!sucursalDestinoId) nuevos.sucursalDestinoId = 'Elegí una sucursal de destino.';
    if (mismaSucursal) nuevos.sucursalDestinoId = 'El destino debe ser distinto al origen.';

    if (!fleteValido) {
      nuevos.costoFleteArs = 'Ingresá un número válido.';
    } else if (fleteArs < 0) {
      nuevos.costoFleteArs = 'El flete no puede ser negativo.';
    }

    if (items.length === 0) {
      nuevos.items = 'Agregá al menos un producto.';
    } else {
      items.forEach((item, i) => {
        if (!item.productoSucursalId) nuevos[`items.${i}.producto`] = 'Elegí un producto.';
        if (!item.cantidad || item.cantidad <= 0) {
          nuevos[`items.${i}.cantidad`] = 'Tiene que ser mayor a 0.';
        }
      });
    }

    // Sin flete no hay nada que repartir entre cuentas.
    if (fleteArs > 0) {
      validarPago({
        mercaderia: fleteArs,
        modo: modoPago,
        filas: filasPago,
        politicaExceso: 'limitar',
      }).forEach((e) => {
        nuevos[e.campo] = e.mensaje;
      });
    }

    return nuevos;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || (pedidoId && !pedido)) return;

    // El botón siempre está habilitado: al tocarlo se muestra lo que falta.
    const nuevos = validar();
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    await crear({
      tipo: 'traslado',
      sucursalId,
      modoReparto: 'monto',
      items,
      cuentas: fleteArs > 0 ? aCuentasInput(pago) : [],
      traslado: {
        sucursalDestinoId,
        pedidoReposicionId: pedidoId ?? anterior?.pedidoReposicionId,
        costoFleteArs: fleteArs > 0 ? fleteArs : undefined,
      },
    });
  };

  return (
    <OperacionFormLayout
      titulo={anterior ? `Editar ${anterior.numero ?? "traslado"}` : "Nuevo traslado"}
      error={error ?? errorDatos ?? errorProductos}
      total={pago.total}
      etiquetaTotal="Costo del traslado"
      etiquetaAccion={etiquetaAccion}
      submitting={submitting}
      onSubmit={handleSubmit}
      cabecera={
        <>
          <div>
            <Select
              id="sucursalOrigen"
              disabled={Boolean(edicion)}
              label="Sucursal origen"
              aria-required="true"
              value={sucursalId}
              onChange={(e) => {
                limpiarError('sucursalId');
                setSucursalElegida(e.target.value);
                setItems([{ productoSucursalId: '', cantidad: 1 }]);
              }}
            >
              <option value="">Seleccionar sucursal origen</option>
              {sucursales.filter((sucursal) => sucursal.id !== pedido?.sucursalId).map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </Select>
            {errores.sucursalId && <span className={styles.errorCampo}>{errores.sucursalId}</span>}
          </div>

          <div>
            <Select
              id="sucursalDestino"
              disabled={Boolean(pedidoId || anterior?.pedidoReposicionId)}
              label="Sucursal destino"
              aria-required="true"
              value={sucursalDestinoId}
              onChange={(e) => {
                limpiarError('sucursalDestinoId');
                setSucursalDestinoId(e.target.value);
              }}
            >
              <option value="">Seleccionar sucursal destino</option>
              {destinos.filter((sucursal) => sucursal.id !== sucursalId).map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </Select>
            {errores.sucursalDestinoId && (
              <span className={styles.errorCampo}>{errores.sucursalDestinoId}</span>
            )}
          </div>

          <div>
            <Input
              label={<>Costo de flete ($) <span className={styles.campoOpcional}>(opcional)</span></>}
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={costoFleteArs}
              onChange={(e) => {
                limpiarError('costoFleteArs');
                setCostoFleteArs(e.target.value);
              }}
            />
            {errores.costoFleteArs && <span className={styles.errorCampo}>{errores.costoFleteArs}</span>}
          </div>
        </>
      }
      resumen={
        <ResumenOperacion
          mercaderia={fleteArs}
          recargos={pago.recargos}
          total={pago.total}
          etiquetaTotal="Costo del traslado"
          etiquetaAccion={etiquetaAccion}
          submitting={submitting}
        />
      }
    >
      <div>
        <ItemsEditor
          sucursalId={sucursalId}
          items={items}
          onChange={setItems}
          modo="traslado"
          errores={errores}
          onCampoEditado={limpiarError}
          unidades={-unidades}
          sucursalNombre={sucursales.find((sucursal) => sucursal.id === sucursalId)?.nombre}
        />
        {errores.items && <span className={styles.errorCampo}>{errores.items}</span>}
      </div>

      {fleteArs > 0 && (
        <PagoEditor
          mercaderia={fleteArs}
          modo={modoPago}
          onModoChange={setModoPago}
          filas={filasPago}
          onFilasChange={setFilasPago}
          onTasasChange={handleTasasChange}
          errores={errores}
          onCampoEditado={limpiarError}
          etiquetaAccion="pagar"
          etiquetaDebita="Debita"
          politicaExceso="limitar"
          titulo="Flete a pagar al despachar"
        />
      )}
    </OperacionFormLayout>
  );
}
