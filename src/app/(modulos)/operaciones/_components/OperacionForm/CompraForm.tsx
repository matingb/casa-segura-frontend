'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Input from '../../../../../components/ui/Input/Input';
import Select from '../../../../../components/ui/Select/Select';
import { useSucursales } from '../../../../../context/SucursalContext';
import { proveedorClient, Proveedor } from '../../../../../lib/api/proveedor.client';
import { pedidoReposicionClient } from '../../../../../lib/api/pedido-reposicion.client';
import { CompraStockDestino, OperacionItemInput } from '../../../../../lib/types/OperacionCrear';
import { useOperacionCrear, type EdicionOperacion } from '../../_hooks/useOperacionCrear';
import ItemsEditor, { importeItem } from './ItemsEditor';
import PagoEditor from './PagoEditor';
import StockCompraEditor from './StockCompraEditor';
import { ModoStockCompra, resolverStockCompra } from './stock-compra';
import ResumenOperacion from './ResumenOperacion';
import OperacionFormLayout from './OperacionFormLayout';
import { aCuentasInput, calcularPago, validarPago, FilaPago, ModoPagoElegido } from './pago';
import styles from './OperacionFormLayout.module.css';

interface CompraFormProps {
  edicion?: EdicionOperacion;
  pedidoId?: string;
  itemIds?: string[];
}

export default function CompraForm({ pedidoId, itemIds, edicion }: CompraFormProps) {
  const { submitting, error, crear } = useOperacionCrear(edicion);
  const anterior = edicion?.operacion;
  const [presupuesto, setPresupuesto] = useState(false);
  const soloGuardar = presupuesto || Boolean(edicion && !edicion.convertir);
  const etiquetaAccion = edicion?.convertir ? 'Convertir en compra'
    : soloGuardar ? (presupuesto ? 'Guardar presupuesto' : 'Guardar cambios') : 'Registrar compra';
  const { sucursales, isLoading: cargandoSucursales, error: errorSucursales } = useSucursales();

  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [proveedorId, setProveedorId] = useState(anterior?.proveedorId ?? '');
  const [numeroRemito, setNumeroRemito] = useState(anterior?.numeroRemito ?? '');
  const [numeroFactura, setNumeroFactura] = useState(anterior?.numeroFactura ?? '');
  const [items, setItems] = useState<OperacionItemInput[]>(() => anterior?.items.map((item) => ({
    productoSucursalId: '', productoId: item.productoId, productoNombre: item.productoNombre,
    cantidad: item.cantidad, costoUnitArs: item.costoUnitario, alicuotaIva: item.alicuotaIva, ivaArs: item.iva,
  })) ?? [
    { productoSucursalId: '', productoId: '', cantidad: 1 },
  ]);
  const [modoStock, setModoStock] = useState<ModoStockCompra>('pendiente');
  const [sucursalUnica, setSucursalUnica] = useState('');
  const [pedidoDestino, setPedidoDestino] = useState<{ id: string; sucursalId: string; productos: Set<string> }>();
  const [modoPago, setModoPago] = useState<ModoPagoElegido>(edicion ? 'pendiente' : 'unica');
  const [filasPago, setFilasPago] = useState<FilaPago[]>([]);
  const [tasas, setTasas] = useState<Map<string, number>>(new Map());
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pedidoInfoError, setPedidoInfoError] = useState<string | null>(null);

  const handleTasasChange = useCallback((t: Map<string, number>) => setTasas(t), []);

  useEffect(() => {
    proveedorClient.obtenerTodos().then(setProveedores).catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    if (!pedidoId) return;
    let vigente = true;
    pedidoReposicionClient
      .obtenerPorId(pedidoId)
      .then((pedido) => {
        if (!vigente) return;
        if (!pedido) throw new Error('No se encontró el pedido de reposición.');
        setPedidoInfoError(null);
        setPedidoDestino(!['recibido', 'completado', 'cancelado'].includes(pedido.estado) ? {
          id: pedido.id,
          sucursalId: pedido.sucursalId,
          productos: new Set(pedido.items.map((item) => item.productoId)),
        } : undefined);
        if (pedido.proveedorId) setProveedorId(pedido.proveedorId);

        const seleccionados = pedido.items.filter((it) => {
          if (itemIds && itemIds.length > 0) {
            return itemIds.includes(it.productoSucursalId) || itemIds.includes(it.id);
          }
          return (it.cantidadPendiente ?? it.cantidad) > 0;
        });

        if (seleccionados.length > 0) {
          setItems(
            seleccionados.map((it) => {
              const cantidad = it.cantidadPendiente && it.cantidadPendiente > 0
                ? it.cantidadPendiente
                : it.cantidad;
              return {
                productoSucursalId: '',
                productoId: it.productoId,
                productoNombre: it.productoNombre,
                cantidad,
                costoUnitArs: it.costoReposicionArs ?? undefined,
              };
            })
          );
        }
      })
      .catch((err) => {
        if (!vigente) return;
        setPedidoInfoError(err instanceof Error ? err.message : 'No se pudo cargar el pedido de reposición.');
      });
    return () => {
      vigente = false;
    };
  }, [pedidoId, itemIds]);

  const mercaderia = useMemo(
    () => items.reduce((sum, item) => sum + importeItem(item, 'compra'), 0),
    [items]
  );

  const pago = useMemo(
    () => calcularPago(mercaderia, filasPago, tasas, modoPago),
    [mercaderia, filasPago, tasas, modoPago]
  );
  const registrarFinanzasAhora = !soloGuardar && modoPago !== 'pendiente';
  const totalOperacion = registrarFinanzasAhora ? pago.total : mercaderia;

  // Sin un producto con importe cargado no hay monto que repartir entre cuentas.
  const hayProductos = items.some(
    (item) => item.productoId && (item.cantidad || 0) > 0 && (item.costoUnitArs ?? 0) > 0
  );

  /** Limpia el error de un campo apenas el usuario lo edita. */
  const limpiarError = useCallback((campo: string) => {
    setErrores((prev) => {
      if (!(campo in prev)) return prev;
      const resto = { ...prev };
      delete resto[campo];
      return resto;
    });
  }, []);

  const sucursalesActivas = sucursales.filter((sucursal) => sucursal.activo);

  const cambiarDestinos = (indice: number, destinosStock: CompraStockDestino[]) => {
    limpiarError('stock');
    setItems((prev) => prev.map((item, i) => i === indice ? { ...item, destinosStock } : item));
  };

  const validar = (): Record<string, string> => {
    const nuevos: Record<string, string> = {};

    if (!proveedorId) nuevos.proveedorId = 'Elegí un proveedor.';

    if (items.length === 0) {
      nuevos.items = 'Agregá al menos un producto.';
    } else {
      items.forEach((item, i) => {
        if (!item.productoId) nuevos[`items.${i}.producto`] = 'Elegí un producto.';
        if (!Number.isInteger(item.cantidad) || item.cantidad <= 0) {
          nuevos[`items.${i}.cantidad`] = 'Tiene que ser mayor a 0.';
        }
        if (item.costoUnitArs === undefined || item.costoUnitArs <= 0) {
          nuevos[`items.${i}.unitario`] = 'Tiene que ser mayor a 0.';
        }
      });
    }

    if (registrarFinanzasAhora) {
      validarPago({
        mercaderia,
        modo: modoPago,
        filas: filasPago,
        resultado: pago,
        politicaExceso: 'permitir',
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
    const stock = resolverStockCompra({
      modo: soloGuardar ? 'pendiente' : modoStock,
      sucursalUnica,
      items,
      sucursales: new Set(sucursalesActivas.map(({ id }) => id)),
      pedido: pedidoDestino?.id === pedidoId ? pedidoDestino : undefined,
    });
    if (stock.error) nuevos.stock = stock.error;
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    await crear({
      tipo: 'compra',
      ...(presupuesto ? { esPresupuesto: true } : {}),
      recepciones: stock.recepciones,
      registrarFinanzasAhora,
      modoReparto: 'monto',
      items,
      cuentas: registrarFinanzasAhora ? aCuentasInput(pago) : [],
      compra: {
        proveedorId,
        numeroRemito: numeroRemito.trim() || undefined,
        numeroFactura: numeroFactura.trim() || undefined,
        subtotalArs: mercaderia,
        totalArs: totalOperacion,
      },
    });
  };

  return (
    <OperacionFormLayout
      titulo={anterior ? `${edicion?.convertir ? "Convertir" : "Editar"} ${anterior.numero ?? "compra"}` : "Nueva compra"}
      error={error ?? pedidoInfoError}
      total={totalOperacion}
      etiquetaTotal="Total a pagar"
      etiquetaAccion={etiquetaAccion}
      submitting={submitting}
      onSubmit={handleSubmit}
      cabecera={
        <>
          {!edicion && <Select label="Guardar como" value={presupuesto ? 'presupuesto' : 'operacion'}
            onChange={(event) => setPresupuesto(event.target.value === 'presupuesto')}>
            <option value="operacion">Compra</option>
            <option value="presupuesto">Presupuesto</option>
          </Select>}
          <div>
            <Select
              label="Proveedor"
              aria-required="true"
              value={proveedorId}
              onChange={(e) => {
                limpiarError('proveedorId');
                setProveedorId(e.target.value);
              }}
            >
              <option value="">Seleccionar proveedor</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </Select>
            {errores.proveedorId && <span className={styles.errorCampo}>{errores.proveedorId}</span>}
          </div>

          <div>
            <Input
              label="Número de remito"
              placeholder="Opcional"
              value={numeroRemito}
              onChange={(e) => {
                limpiarError('numeroRemito');
                setNumeroRemito(e.target.value);
              }}
            />
            {errores.numeroRemito && <span className={styles.errorCampo}>{errores.numeroRemito}</span>}
          </div>

          <Input
            label={<>Número de factura <span className={styles.campoOpcional}>(opcional)</span></>}
            value={numeroFactura}
            onChange={(e) => setNumeroFactura(e.target.value)}
          />
        </>
      }
      resumen={
        <ResumenOperacion
          mercaderia={pago.mercaderia}
          recargos={pago.recargos}
          total={totalOperacion}
          etiquetaTotal="Total a pagar"
          etiquetaAccion={etiquetaAccion}
          submitting={submitting}
        />
      }
    >
      {pedidoDestino?.id === pedidoId && pedidoDestino && (
        <p>El pedido de reposición se actualizará al recibir sus productos en la sucursal que los solicitó.</p>
      )}
      <div>
        <ItemsEditor
          items={items}
          onChange={(nuevos) => {
            limpiarError('stock');
            setItems(nuevos);
          }}
          modo="compra"
          errores={errores}
          onCampoEditado={limpiarError}
        />
        {errores.items && <span className={styles.errorCampo}>{errores.items}</span>}
      </div>

      {!soloGuardar && <StockCompraEditor
        items={items}
        sucursales={sucursalesActivas}
        cargandoSucursales={cargandoSucursales}
        errorSucursales={errorSucursales}
        modo={modoStock}
        sucursalUnica={sucursalUnica}
        error={errores.stock}
        onModoChange={(modo) => {
          limpiarError('stock');
          setModoStock(modo);
        }}
        onSucursalUnicaChange={(sucursalId) => {
          limpiarError('stock');
          setSucursalUnica(sucursalId);
        }}
        onDestinosChange={cambiarDestinos}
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
        etiquetaAccion="pagar"
        etiquetaDebita="Debita"
        etiquetaPendiente="No pagar ahora"
        detallePendiente="La compra queda pendiente de pago."
        habilitado={hayProductos}
        politicaExceso="permitir"
      />}
    </OperacionFormLayout>
  );
}
