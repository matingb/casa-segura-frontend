'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import Button from '../../../../../components/ui/Button/Button';
import BotonConMotivo from '../../../../../components/ui/Button/BotonConMotivo';
import Input from '../../../../../components/ui/Input/Input';
import MarcaObligatoria from '../../../../../components/ui/MarcaObligatoria/MarcaObligatoria';
import Modal from '../../../../../components/ui/Modal/Modal';
import Select from '../../../../../components/ui/Select/Select';
import { useSucursales } from '../../../../../context/SucursalContext';
import { pedidoReposicionClient } from '../../../../../lib/api/pedido-reposicion.client';
import type { PedidoReposicion } from '../../../../../lib/types/PedidoReposicion';
import { operacionesClient } from '../../../../../lib/api/operaciones.client';
import { OperacionDetalle } from '../../../../../lib/types/OperacionDetalle';
import { formatFecha } from '../../../../../lib/utils/formatters';
import styles from './RegistrarImpactoStockModal.module.css';

interface RegistrarImpactoStockModalProps {
  operacion: OperacionDetalle;
  onClose: () => void;
  onRegistered: () => Promise<void> | void;
}

function SucursalRecepcion({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { sucursales, isLoading, error } = useSucursales();
  return (
    <Select
      label="Sucursal de recepción"
      aria-required="true"
      value={value}
      disabled={isLoading || sucursales.length === 0}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{error || (isLoading ? 'Cargando sucursales…'
        : sucursales.length === 0 ? 'No hay sucursales disponibles' : 'Elegí una sucursal')}</option>
      {sucursales.map((sucursal) => <option key={sucursal.id} value={sucursal.id}>{sucursal.nombre}</option>)}
    </Select>
  );
}

export default function RegistrarImpactoStockModal({
  operacion,
  onClose,
  onRegistered,
}: RegistrarImpactoStockModalProps) {
  const esCompra = operacion.tipoNombre === 'Compra';
  const accion = esCompra ? 'ingreso' : 'salida';
  const pendientes = useMemo(
    () => operacion.items.filter((item) => (item.cantidadPendienteStock ?? 0) > 0),
    [operacion.items]
  );
  const [cantidades, setCantidades] = useState<Record<string, string>>(() =>
    Object.fromEntries(pendientes.map((item) => [item.id, String(item.cantidadPendienteStock ?? 0)]))
  );
  const solicitudId = useRef<string | null>(null);
  const [sucursalId, setSucursalId] = useState('');
  const [pedidoId, setPedidoId] = useState('');
  const [pedidos, setPedidos] = useState<PedidoReposicion[]>([]);
  const [errorPedidos, setErrorPedidos] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!esCompra) return;
    let vigente = true;
    pedidoReposicionClient.obtenerTodos()
      .then((resultado) => { if (vigente) setPedidos(resultado); })
      .catch(() => { if (vigente) setErrorPedidos('No se pudieron cargar los pedidos de reposición.'); });
    return () => { vigente = false; };
  }, [esCompra]);
  const pedidosDeSucursal = pedidos.filter((pedido) => pedido.sucursalId === sucursalId
    && !['recibido', 'completado', 'cancelado'].includes(pedido.estado)
    && pedido.items?.some((item) => pendientes.some((linea) => linea.productoId === item.productoId)));

  const [submitting, setSubmitting] = useState(false);
  const totalAImpactar = pendientes.reduce((total, item) => total + (Number(cantidades[item.id]) || 0), 0);

  const errorCantidad = (item: typeof pendientes[number], valor: string): string | null => {
    if (valor === '') return null;

    const cantidad = Number(valor);
    const pendiente = item.cantidadPendienteStock ?? 0;
    if (!Number.isInteger(cantidad) || cantidad < 0) {
      return `La cantidad para ${item.productoNombre} debe ser un entero mayor o igual a cero.`;
    }
    if (cantidad > pendiente) {
      return `La cantidad para ${item.productoNombre} no puede superar las ${pendiente} unidades pendientes.`;
    }
    return null;
  };

  const hayCantidadInvalida = pendientes.some((item) => errorCantidad(item, cantidades[item.id] ?? '') !== null);

  const handleCantidadChange = (item: typeof pendientes[number], valor: string) => {
    const siguientesCantidades = { ...cantidades, [item.id]: valor };
    const itemInvalido = pendientes.find((pendiente) =>
      errorCantidad(pendiente, siguientesCantidades[pendiente.id] ?? '') !== null
    );

    setCantidades(siguientesCantidades);
    setError(itemInvalido
      ? errorCantidad(itemInvalido, siguientesCantidades[itemInvalido.id] ?? '')!
      : '');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    if (esCompra && !sucursalId) {
      setError('Elegí una sucursal de recepción.');
      return;
    }
    const items = pendientes
      .map((item) => ({ item, cantidad: Number(cantidades[item.id] || 0) }))
      .filter(({ cantidad }) => cantidad > 0);

    if (items.length === 0) {
      setError('Indicá una cantidad mayor a cero en al menos una línea.');
      return;
    }
    for (const { item, cantidad } of items) {
      if (!Number.isInteger(cantidad) || cantidad > (item.cantidadPendienteStock ?? 0)) {
        setError(`La cantidad para ${item.productoNombre} debe ser un entero y no superar lo pendiente.`);
        return;
      }
    }

    try {
      setSubmitting(true);
      setError('');
      if (esCompra) solicitudId.current ??= crypto.randomUUID();
      await operacionesClient.registrarImpactoStock(operacion.id, {
        ...(esCompra ? {
          solicitudId: solicitudId.current!,
          sucursalId,
          ...(pedidoId ? { pedidoReposicionId: pedidoId } : {}),
        } : {}),
        items: items.map(({ item, cantidad }) => ({ operacionDetalleId: item.id, cantidad })),
      });
      await onRegistered();
    } catch (err) {
      setError(err instanceof Error ? err.message : `No se pudo registrar la ${accion} de stock.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={`Registrar ${accion} de stock`}
      onClose={onClose}
      size="wide"
      className={styles.modal}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>Cancelar</Button>
          <BotonConMotivo
            type="submit"
            form="registrar-impacto-stock-form"
            disabled={submitting}
            motivo={esCompra && !sucursalId ? 'Elegí una sucursal de recepción.'
              : hayCantidadInvalida ? 'Revisá las cantidades marcadas.'
                : totalAImpactar <= 0 ? 'Ingresá una cantidad mayor a cero.' : undefined}
          >
            {submitting ? 'Guardando...' : `Registrar ${accion}`}
          </BotonConMotivo>
        </>
      }
    >
      <form id="registrar-impacto-stock-form" className={styles.form} onSubmit={handleSubmit}>
        <p className={styles.intro}>
          Indicá solo las unidades que {esCompra ? 'ingresaron' : 'salieron'} físicamente ahora. El resto seguirá pendiente.
        </p>
        {esCompra && (
          <>
            <SucursalRecepcion value={sucursalId} onChange={(id) => {
              setSucursalId(id);
              setPedidoId('');
              setError('');
            }} />
            {pedidosDeSucursal.length > 0 && (
              <Select label="Pedido de reposición (opcional)" value={pedidoId} onChange={(e) => setPedidoId(e.target.value)}>
                <option value="">Sin pedido de reposición</option>
                {pedidosDeSucursal.map((pedido) => (
                  <option key={pedido.id} value={pedido.id}>
                    {formatFecha(pedido.fecha)} · {pedido.productoNombre}
                  </option>
                ))}
              </Select>
            )}
            {sucursalId && errorPedidos && <p className={styles.error} role="alert">{errorPedidos}</p>}
          </>
        )}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Producto</th>
                <th className={styles.num}>Total</th>
                <th className={styles.num}>{esCompra ? 'Recibido' : 'Impactado'}</th>
                <th className={styles.num}>Pendiente</th>
                <th>Última modificación</th>
                <th className={styles.num}>{esCompra ? 'A recibir' : 'A impactar'}<MarcaObligatoria /></th>
              </tr>
            </thead>
            <tbody>
              {pendientes.map((item) => {
                const pendiente = item.cantidadPendienteStock ?? 0;
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.productoNombre}</strong>
                      {item.productoCodigo && <span className={styles.codigo}>{item.productoCodigo}</span>}
                    </td>
                    <td className={styles.num}>{item.cantidad}</td>
                    <td className={styles.num}>{item.cantidadImpactadaStock ?? 0}</td>
                    <td className={styles.num}>{pendiente}</td>
                    <td>{item.ultimaModificacionStock ? formatFecha(item.ultimaModificacionStock) : 'Sin impactos'}</td>
                    <td className={styles.num}>
                      <Input
                        label=""
                        aria-label={`Cantidad a impactar de ${item.productoNombre}`}
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max={pendiente}
                        step="1"
                        value={cantidades[item.id] ?? ''}
                        aria-invalid={errorCantidad(item, cantidades[item.id] ?? '') ? true : undefined}
                        onChange={(event) => handleCantidadChange(item, event.target.value)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
