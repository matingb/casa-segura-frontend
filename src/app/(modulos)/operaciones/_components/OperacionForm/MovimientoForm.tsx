'use client';

import { useCallback, useMemo, useState } from 'react';
import Button from '../../../../../components/ui/Button/Button';
import Select from '../../../../../components/ui/Select/Select';
import { useSucursales } from '../../../../../context/SucursalContext';
import { useOperacionCrear } from '../../_hooks/useOperacionCrear';
import { useOperacionDetalle } from '../../_hooks/useOperacionDetalle';
import type { OperacionItemInput } from '../../../../../lib/types/OperacionCrear';
import ItemsEditor from './ItemsEditor';
import PagoEditor from './PagoEditor';
import ResumenOperacion from './ResumenOperacion';
import OperacionFormLayout from './OperacionFormLayout';
import { aCuentasInput, calcularPago, validarPago, FilaPago } from './pago';
import styles from './OperacionFormLayout.module.css';

export default function MovimientoForm({ ajuste = false, trasladoId }: { ajuste?: boolean; trasladoId?: string }) {
  const { sucursales } = useSucursales();
  const traslado = useOperacionDetalle(trasladoId ?? '');
  const opcionesSucursal = trasladoId
    ? sucursales.filter((sucursal) => sucursal.activo && [traslado.operacion?.sucursalId, traslado.operacion?.sucursalDestinoId].includes(sucursal.id))
    : sucursales;
  const { submitting, error, crear } = useOperacionCrear();

  const [sucursalElegida, setSucursalElegida] = useState('');
  const [tipoMovimiento, setTipoMovimiento] = useState<'ingreso' | 'egreso'>(trasladoId ? 'egreso' : 'ingreso');
  const [descripcion, setDescripcion] = useState('');
  const [recurso, setRecurso] = useState(trasladoId ? 'stock' : 'dinero');
  const esStock = recurso === 'stock';
  const [items, setItems] = useState<OperacionItemInput[]>([{ productoSucursalId: '', cantidad: 1 }]);
  const etiquetaAccion = ajuste ? 'Registrar ajuste' : 'Registrar movimiento';
  const [filasPago, setFilasPago] = useState<FilaPago[]>([{ cuentaFinancieraId: '' }]);
  const [tasas, setTasas] = useState<Map<string, number>>(new Map());
  const [errores, setErrores] = useState<Record<string, string>>({});

  const handleTasasChange = useCallback((t: Map<string, number>) => setTasas(t), []);

  const preferida = opcionesSucursal.find((sucursal) => sucursal.id === traslado.operacion?.sucursalDestinoId);
  const sucursalId = sucursalElegida || preferida?.id || opcionesSucursal[0]?.id || '';

  // El monto del movimiento se deriva de las cuentas, no al revés.
  const pago = useMemo(
    () => calcularPago(0, filasPago, tasas, 'derivado'),
    [filasPago, tasas]
  );

  const esIngreso = tipoMovimiento === 'ingreso';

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

    if (!sucursalId) nuevos.sucursalId = 'Elegí una sucursal.';

    if (ajuste && !descripcion.trim()) nuevos.descripcion = 'Ingresá el motivo del ajuste.';
    if (esStock) {
      if (!items.length) nuevos.items = 'Agregá un producto.';
      items.forEach((item, indice) => {
        if (!item.productoSucursalId) nuevos[`items.${indice}.producto`] = 'Elegí un producto.';
        if (!Number.isInteger(item.cantidad) || item.cantidad <= 0) nuevos[`items.${indice}.cantidad`] = 'Ingresá una cantidad entera mayor a cero.';
      });
    } else {
      validarPago({ mercaderia: 0, modo: 'derivado', filas: filasPago }).forEach((e) => { nuevos[e.campo] = e.mensaje; });
    }

    return nuevos;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || (trasladoId && !traslado.operacion?.acciones?.ajustar)) return;

    // El botón siempre está habilitado: al tocarlo se muestra lo que falta.
    const nuevos = validar();
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    await crear({
      tipo: ajuste ? 'ajuste' : 'movimiento',
      operacionRelacionadaId: trasladoId,
      ...(esStock ? { items } : {}),
      sucursalId,
      // El monto del movimiento lo deriva el backend de las cuentas cargadas.
      cuentas: esStock ? [] : aCuentasInput(pago),
      movimiento: {
        tipo: tipoMovimiento,
        descripcion: descripcion.trim() || undefined,
      },
    });
  };

  return (
    <OperacionFormLayout
      titulo={`${ajuste ? "Nuevo ajuste" : "Nuevo movimiento"} — ${esIngreso ? 'Ingreso' : 'Egreso'}`}
      error={error ?? (trasladoId ? traslado.error
        ?? (!traslado.isLoading && !traslado.operacion?.acciones?.ajustar ? 'El traslado no está disponible para ajustes.' : undefined)
        : undefined)}
      total={pago.total}
      etiquetaTotal={esIngreso ? 'Total a ingresar' : 'Total a egresar'}
      etiquetaAccion={etiquetaAccion}
      submitting={submitting}
      onSubmit={handleSubmit}
      cabecera={
        <>
          <div>
            <Select
              id="sucursal"
              label="Sucursal"
              aria-required="true"
              value={sucursalId}
              onChange={(e) => {
                limpiarError('sucursalId');
                setSucursalElegida(e.target.value);
                setItems([{ productoSucursalId: '', cantidad: 1 }]);
              }}
            >
              <option value="">Seleccionar sucursal</option>
              {opcionesSucursal.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </Select>
            {errores.sucursalId && <span className={styles.errorCampo}>{errores.sucursalId}</span>}
          </div>

          <Select label="Recurso" value={recurso} onChange={(e) => {
            setRecurso(e.target.value);
            if (!ajuste && e.target.value === 'stock') setTipoMovimiento('egreso');
          }}>
            <option value="dinero">Dinero</option>
            <option value="stock">Stock</option>
          </Select>

          <Select
            disabled={!ajuste && esStock}
            label="Tipo"
            aria-required="true"
            value={tipoMovimiento}
            onChange={(e) => setTipoMovimiento(e.target.value as 'ingreso' | 'egreso')}
          >
            <option value="ingreso">Ingreso</option>
            <option value="egreso">Egreso</option>
          </Select>

          <div className={styles.campoAncho}>
            <label htmlFor="descripcion">
              {ajuste ? 'Motivo' : 'Descripción (opcional)'}
            </label>
            <textarea
              id="descripcion"
              className={styles.textarea}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={3}
              aria-required={ajuste}
            />
            {errores.descripcion && <span className={styles.errorCampo}>{errores.descripcion}</span>}
          </div>
        </>
      }
      resumen={
        esStock ? <Button type="submit" variant="primary" disabled={submitting}>{etiquetaAccion}</Button> : <ResumenOperacion
          mercaderia={pago.mercaderia}
          recargos={pago.recargos}
          total={pago.total}
          etiquetaTotal={esIngreso ? 'Total a ingresar' : 'Total a egresar'}
          etiquetaAccion={etiquetaAccion}
          submitting={submitting}
        />
      }
    >
      {esStock ? <div>
        <ItemsEditor modo="traslado" sucursalId={sucursalId} items={items} onChange={setItems}
          errores={errores} onCampoEditado={limpiarError} ocultarImpacto={esIngreso} />
        {errores.items && <p role="alert">{errores.items}</p>}
      </div> : <PagoEditor
        mercaderia={0}
        modo="derivado"
        onModoChange={() => {}}
        filas={filasPago}
        onFilasChange={setFilasPago}
        onTasasChange={handleTasasChange}
        errores={errores}
        onCampoEditado={limpiarError}
        etiquetaAccion={esIngreso ? 'ingresar' : 'egresar'}
        etiquetaDebita={esIngreso ? 'Acredita' : 'Debita'}
        titulo="Cuentas financieras"
        etiquetaBase="Monto"
      />}
    </OperacionFormLayout>
  );
}
