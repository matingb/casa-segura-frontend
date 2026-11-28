'use client';

import { useEffect, useState } from 'react';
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
import { StockItem } from '../../../../lib/types/Stock';
import { useToast } from '../../../../context/ToastContext';
import styles from './PedidoReposicionForm.module.css';

interface FilaPedidoItem {
  productoSucursalId: string;
  cantidad: string;
}

export default function PedidoReposicionForm() {
  const router = useRouter();
  const { showError, showSuccess } = useToast();
  const { sucursales } = useSucursales();

  const [sucursalId, setSucursalId] = useState('');
  const [items, setItems] = useState<FilaPedidoItem[]>([{ productoSucursalId: '', cantidad: '1' }]);

  const [productos, setProductos] = useState<StockItem[]>([]);
  const [loadingProductos, setLoadingProductos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sucursalId) {
      setProductos([]);
      setItems([{ productoSucursalId: '', cantidad: '1' }]);
      return;
    }
    setLoadingProductos(true);
    setItems([{ productoSucursalId: '', cantidad: '1' }]);
    stockClient
      .obtenerPaginado({ limit: 200, offset: 0, sucursalId, operativo: true })
      .then((res) => setProductos(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoadingProductos(false));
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
      setError('Seleccioná una sucursal.');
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
      await pedidoReposicionClient.crear({
        sucursalId,
        items: validos.map((it) => ({
          productoSucursalId: it.productoSucursalId,
          cantidad: Number(it.cantidad),
        })),
      });
      showSuccess('Pedido de reposición creado correctamente.');
      router.push('/pedidos-reposicion');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo crear el pedido de reposición. Intenta nuevamente.';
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
            <Select label="Sucursal" value={sucursalId} onChange={(e) => setSucursalId(e.target.value)} required>
              <option value="">Seleccionar sucursal</option>
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </Select>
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
                          ? 'Seleccioná una sucursal primero'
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
            <Button type="button" variant="secondary" onClick={() => router.push('/pedidos-reposicion')}>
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
