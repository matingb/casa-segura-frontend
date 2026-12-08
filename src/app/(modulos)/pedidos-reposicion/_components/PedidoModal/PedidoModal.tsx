'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Modal from '../../../../../components/ui/Modal/Modal';
import Button from '../../../../../components/ui/Button/Button';
import IconButton from '../../../../../components/ui/IconButton/IconButton';
import Input from '../../../../../components/ui/Input/Input';
import Select from '../../../../../components/ui/Select/Select';
import Combobox from '../../../../../components/ui/Combobox/Combobox';
import { stockClient } from '../../../../../lib/api/stock.client';
import type { StockItem } from '../../../../../lib/types/Stock';
import type {
  NivelUrgencia,
  PedidoReposicion,
  PedidoReposicionActualizarInput,
  PedidoReposicionCrearInput,
} from '../../../../../lib/types/PedidoReposicion';
import styles from './PedidoModal.module.css';

interface FilaDraft {
  productoSucursalId: string;
  cantidad: string;
}

interface PedidoModalProps {
  abierto: boolean;
  pedidoEditar?: PedidoReposicion | null;
  sucursalesPdv: Array<{ id: string; nombre: string }>;
  sucursalFijaId?: string;
  submitting: boolean;
  onClose: () => void;
  onCrear: (payload: PedidoReposicionCrearInput) => Promise<void> | void;
  onActualizar: (id: string, payload: PedidoReposicionActualizarInput) => Promise<void> | void;
}

export default function PedidoModal({
  abierto,
  pedidoEditar,
  sucursalesPdv,
  sucursalFijaId,
  submitting,
  onClose,
  onCrear,
  onActualizar,
}: PedidoModalProps) {
  const esEdicion = Boolean(pedidoEditar);
  const [sucursalId, setSucursalId] = useState('');
  const [urgencia, setUrgencia] = useState<NivelUrgencia>('media');
  const [notas, setNotas] = useState('');
  const [filas, setFilas] = useState<FilaDraft[]>([{ productoSucursalId: '', cantidad: '1' }]);
  const [productos, setProductos] = useState<StockItem[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setError(null);
    if (pedidoEditar) {
      setSucursalId(pedidoEditar.sucursalId);
      setUrgencia(pedidoEditar.urgencia ?? 'media');
      setNotas(pedidoEditar.notas ?? '');
      const lineasIniciales =
        pedidoEditar.items && pedidoEditar.items.length > 0
          ? pedidoEditar.items.map((it) => ({
              productoSucursalId: it.productoSucursalId,
              cantidad: String(it.cantidad),
            }))
          : [{ productoSucursalId: '', cantidad: '1' }];
      setFilas(lineasIniciales);
      return;
    }

    const defaultSucursal = sucursalFijaId || sucursalesPdv[0]?.id || '';
    setSucursalId(defaultSucursal);
    setUrgencia('media');
    setNotas('');
    setFilas([{ productoSucursalId: '', cantidad: '1' }]);
  }, [abierto, pedidoEditar, sucursalFijaId, sucursalesPdv]);

  useEffect(() => {
    if (!abierto || !sucursalId) {
      setProductos([]);
      return;
    }
    let vigente = true;
    setCargandoProductos(true);
    stockClient
      .obtenerTodos({ sucursalId, operativo: true })
      .then((res) => {
        if (vigente) setProductos(res);
      })
      .catch((err) => console.error('Error cargando stock de sucursal:', err))
      .finally(() => {
        if (vigente) setCargandoProductos(false);
      });
    return () => {
      vigente = false;
    };
  }, [abierto, sucursalId]);

  const opcionesProducto = useMemo(
    () =>
      productos.map((p) => ({
        value: p.id,
        label: `${p.codigo ? `[${p.codigo}] ` : ''}${p.nombre} (disp: ${p.cantidadDisponible})`,
      })),
    [productos]
  );

  if (!abierto) return null;

  const cambiarSucursal = (nuevaSucursalId: string) => {
    setSucursalId(nuevaSucursalId);
    setFilas([{ productoSucursalId: '', cantidad: '1' }]);
    setError(null);
  };

  const agregarFila = () => {
    setFilas((prev) => [...prev, { productoSucursalId: '', cantidad: '1' }]);
  };

  const quitarFila = (idx: number) => {
    setFilas((prev) => prev.filter((_, i) => i !== idx));
  };

  const actualizarFila = (idx: number, patch: Partial<FilaDraft>) => {
    setFilas((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleSubmit = async () => {
    setError(null);
    if (!sucursalId) {
      setError('Seleccioná una sucursal solicitante.');
      return;
    }

    const completas = filas.filter((f) => f.productoSucursalId);
    if (completas.length === 0) {
      setError('Agregá al menos un producto al pedido.');
      return;
    }

    const acumulado = new Map<string, number>();
    for (const fila of completas) {
      const cant = Number(fila.cantidad);
      if (!Number.isInteger(cant) || cant <= 0) {
        setError('Todas las cantidades solicitadas deben ser enteros mayores a 0.');
        return;
      }
      if (acumulado.has(fila.productoSucursalId)) {
        setError('No podés repetir el mismo producto en un pedido.');
        return;
      }
      acumulado.set(fila.productoSucursalId, cant);
    }

    const items = Array.from(acumulado.entries()).map(([productoSucursalId, cantidad]) => ({
      productoSucursalId,
      cantidad,
    }));

    if (esEdicion && pedidoEditar) {
      await onActualizar(pedidoEditar.id, {
        urgencia,
        notas: notas.trim(),
        items,
      });
      return;
    }

    await onCrear({
      sucursalId,
      urgencia,
      notas: notas.trim(),
      items,
    });
  };

  return (
    <Modal
      title={
        esEdicion
          ? `Editar Pedido ${pedidoEditar?.numero ?? ''}`
          : 'Nuevo Pedido de Reposición'
      }
      size="wide"
      onClose={onClose}
      footer={
        <div className={styles.footerActions}>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => void handleSubmit()}
            disabled={submitting}
          >
            {submitting
              ? 'Guardando...'
              : esEdicion
                ? 'Guardar cambios'
                : 'Crear pedido'}
          </Button>
        </div>
      }
    >
      <div className={styles.formBody}>
        {error && (
          <div className={styles.errorBox} role="alert">
            {error}
          </div>
        )}

        <div className={styles.topGrid}>
          <Select
            label="Sucursal solicitante"
            value={sucursalId}
            disabled={esEdicion || Boolean(sucursalFijaId)}
            onChange={(e) => cambiarSucursal(e.target.value)}
            required
          >
            <option value="">Seleccionar sucursal</option>
            {sucursalesPdv.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </Select>

          <Select
            label="Nivel de urgencia"
            value={urgencia}
            onChange={(e) => setUrgencia(e.target.value as NivelUrgencia)}
            required
          >
            <option value="critica">Crítica</option>
            <option value="alta">Alta</option>
            <option value="media">Media</option>
            <option value="baja">Baja</option>
          </Select>
        </div>

        <div>
          <div className={styles.itemsHeader}>
            <span className={styles.itemsTitle}>Productos solicitados</span>
            <Button
              type="button"
              variant="secondary"
              onClick={agregarFila}
              disabled={!sucursalId}
            >
              <Plus size={15} aria-hidden="true" />
              Agregar producto
            </Button>
          </div>

          <div className={styles.itemsList}>
            {filas.map((fila, idx) => (
              <div key={idx} className={styles.itemRow}>
                <Combobox
                  label={idx === 0 ? 'Producto' : undefined}
                  required
                  options={opcionesProducto}
                  value={fila.productoSucursalId}
                  onChange={(val) => actualizarFila(idx, { productoSucursalId: val })}
                  placeholder={
                    !sucursalId
                      ? 'Seleccioná una sucursal primero'
                      : cargandoProductos
                        ? 'Cargando productos...'
                        : 'Buscar producto...'
                  }
                  disabled={!sucursalId || cargandoProductos}
                  loading={cargandoProductos}
                />

                <Input
                  label={idx === 0 ? 'Cantidad' : undefined}
                  type="number"
                  min={1}
                  step="1"
                  value={fila.cantidad}
                  onChange={(e) => actualizarFila(idx, { cantidad: e.target.value })}
                  required
                />

                <IconButton
                  icon={<Trash2 size={16} />}
                  label={`Quitar producto fila ${idx + 1}`}
                  onClick={() => quitarFila(idx)}
                  disabled={filas.length === 1}
                />
              </div>
            ))}
          </div>
        </div>

        <Input
          label="Observaciones (opcional)"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          placeholder="Ej: Reposición por reserva de obra o quiebre de mostrador..."
        />
      </div>
    </Modal>
  );
}
