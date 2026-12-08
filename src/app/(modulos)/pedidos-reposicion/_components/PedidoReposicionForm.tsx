'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import Card from '../../../../components/ui/Card/Card';
import Button from '../../../../components/ui/Button/Button';
import IconButton from '../../../../components/ui/IconButton/IconButton';
import Input from '../../../../components/ui/Input/Input';
import Select from '../../../../components/ui/Select/Select';
import Combobox from '../../../../components/ui/Combobox/Combobox';
import { useSucursales } from '../../../../context/SucursalContext';
import { stockClient } from '../../../../lib/api/stock.client';
import { pedidoReposicionClient } from '../../../../lib/api/pedido-reposicion.client';
import type { NivelUrgencia } from '../../../../lib/types/PedidoReposicion';
import type { StockItem } from '../../../../lib/types/Stock';
import { useToast } from '../../../../context/ToastContext';
import {
  ETIQUETA_URGENCIA,
  leerContextoReposicionSesion,
} from '../_lib/logicaReposicion';
import styles from './PedidoReposicionForm.module.css';

interface FilaPedidoItem {
  productoSucursalId: string;
  cantidad: string;
}

export default function PedidoReposicionForm() {
  const router = useRouter();
  const { showError, showSuccess } = useToast();
  const { sucursales } = useSucursales();

  const sucursalesPdv = useMemo(
    () => sucursales.filter((s) => !s.esCentral && s.activo),
    [sucursales]
  );

  const [sucursalId, setSucursalId] = useState('');
  const [urgencia, setUrgencia] = useState<NivelUrgencia>('media');
  const [notas, setNotas] = useState('');
  const [items, setItems] = useState<FilaPedidoItem[]>([
    { productoSucursalId: '', cantidad: '1' },
  ]);

  const [productos, setProductos] = useState<StockItem[]>([]);
  const [loadingProductos, setLoadingProductos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sucursalId || sucursalesPdv.length === 0) return;
    const sesion = leerContextoReposicionSesion();
    if (
      sesion?.modo === 'pdv' &&
      sesion.contextoSucursalId &&
      sucursalesPdv.some((s) => s.id === sesion.contextoSucursalId)
    ) {
      setSucursalId(sesion.contextoSucursalId);
      return;
    }
    if (sucursalesPdv.length === 1) {
      setSucursalId(sucursalesPdv[0].id);
    }
  }, [sucursalesPdv, sucursalId]);

  useEffect(() => {
    if (!sucursalId) {
      setProductos([]);
      setItems([{ productoSucursalId: '', cantidad: '1' }]);
      return;
    }
    let cancelado = false;
    setLoadingProductos(true);
    setItems([{ productoSucursalId: '', cantidad: '1' }]);
    stockClient
      .obtenerTodos({ sucursalId, operativo: true })
      .then((res) => {
        if (!cancelado) setProductos(res);
      })
      .catch((err) => {
        if (!cancelado) console.error(err);
      })
      .finally(() => {
        if (!cancelado) setLoadingProductos(false);
      });
    return () => {
      cancelado = true;
    };
  }, [sucursalId]);

  const agregarFila = () => {
    setItems((prev) => [...prev, { productoSucursalId: '', cantidad: '1' }]);
  };

  const quitarFila = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const actualizarFila = (index: number, patch: Partial<FilaPedidoItem>) => {
    setItems((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!sucursalId) {
      setError('Seleccioná un punto de venta.');
      return;
    }

    const validos = items.filter((it) => it.productoSucursalId);
    if (validos.length === 0) {
      setError('Agregá al menos un producto al pedido.');
      return;
    }

    const ids = validos.map((it) => it.productoSucursalId);
    if (new Set(ids).size !== ids.length) {
      setError('No podés repetir el mismo producto en un pedido.');
      return;
    }

    for (const item of validos) {
      const cantidad = Number(item.cantidad);
      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        setError('Cada producto debe tener una cantidad entera mayor a 0.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const contextoSesion = leerContextoReposicionSesion() ?? undefined;
      const creado = await pedidoReposicionClient.crear(
        {
          sucursalId,
          urgencia,
          notas: notas.trim() || undefined,
          items: validos.map((it) => ({
            productoSucursalId: it.productoSucursalId,
            cantidad: Number(it.cantidad),
          })),
        },
        contextoSesion
      );
      showSuccess(`Pedido ${creado.numero} creado correctamente.`);
      router.push('/pedidos-reposicion');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo crear el pedido de reposición. Intentá nuevamente.';
      showError(msg);
      console.error('Error al crear pedido de reposición:', err);
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const productoOptions = productos.map((p) => ({
    value: p.id,
    label: `${p.codigo ? `[${p.codigo}] ` : ''}${p.nombre} (disp: ${p.cantidadDisponible})`,
  }));

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>Nuevo pedido de reposición</h1>

      <Card>
        <form onSubmit={handleSubmit} className={styles.form}>
          {error && <div className={styles.errorBanner}>{error}</div>}

          <div className={styles.grid}>
            <Select
              label="Punto de Venta"
              value={sucursalId}
              onChange={(e) => setSucursalId(e.target.value)}
              required
            >
              <option value="">Seleccionar punto de venta</option>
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
              {(['critica', 'alta', 'media', 'baja'] as NivelUrgencia[]).map((u) => (
                <option key={u} value={u}>
                  {ETIQUETA_URGENCIA[u]}
                </option>
              ))}
            </Select>
          </div>

          <div className={styles.notasField}>
            <label htmlFor="notas-pedido" className={styles.notasLabel}>
              Notas (opcional)
            </label>
            <textarea
              id="notas-pedido"
              className={styles.notasTextarea}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej: Reposición urgente por quiebre de stock en mostrador..."
            />
          </div>

          <div className={styles.itemsSection}>
            <div className={styles.itemsHeader}>
              <h2 className={styles.itemsTitle}>Productos solicitados</h2>
              <Button
                type="button"
                variant="secondary"
                onClick={agregarFila}
                disabled={!sucursalId}
              >
                <Plus size={16} aria-hidden="true" /> Agregar producto
              </Button>
            </div>

            <div className={styles.itemsList}>
              {items.map((item, index) => (
                <div key={index} className={styles.itemRow}>
                  <div className={styles.itemProducto}>
                    <Combobox
                      label={index === 0 ? 'Producto' : undefined}
                      required
                      options={productoOptions}
                      value={item.productoSucursalId}
                      onChange={(val) => actualizarFila(index, { productoSucursalId: val })}
                      placeholder={
                        !sucursalId
                          ? 'Seleccioná un punto de venta primero'
                          : loadingProductos
                          ? 'Cargando productos...'
                          : 'Buscar producto...'
                      }
                      disabled={!sucursalId || loadingProductos}
                      loading={loadingProductos}
                    />
                  </div>

                  <div className={styles.itemCantidad}>
                    <Input
                      label={index === 0 ? 'Cantidad' : undefined}
                      type="number"
                      min={1}
                      step="1"
                      value={item.cantidad}
                      onChange={(e) => actualizarFila(index, { cantidad: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.itemAccion}>
                    <IconButton
                      icon={<Trash2 size={16} />}
                      label="Quitar producto"
                      onClick={() => quitarFila(index)}
                      disabled={items.length === 1}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.actions}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push('/pedidos-reposicion')}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Guardando...' : 'Registrar pedido'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
