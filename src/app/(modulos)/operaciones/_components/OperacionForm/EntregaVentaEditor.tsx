import type { OperacionItemInput } from '../../../../../lib/types/OperacionCrear';
import PanelStock from './PanelStock';
import styles from './PagoEditor.module.css';
import stockStyles from './StockCompraEditor.module.css';

const modos = [
  { id: 'completa', nombre: 'Entrega completa', detalle: 'Entregá todas las unidades ahora' },
  { id: 'porProducto', nombre: 'Por producto', detalle: 'Elegí cuántas unidades entregar de cada producto' },
  { id: 'pendiente', nombre: 'No entregar ahora', detalle: 'La venta queda pendiente de entrega' },
] as const;

export type ModoEntregaVenta = typeof modos[number]['id'];

interface EntregaVentaEditorProps {
  items: OperacionItemInput[];
  sucursalNombre?: string;
  modo: ModoEntregaVenta;
  errores: Record<string, string>;
  onModoChange: (modo: ModoEntregaVenta) => void;
  onCantidadChange: (indice: number, cantidad: number) => void;
}

export default function EntregaVentaEditor({
  items, sucursalNombre, modo, errores, onModoChange, onCantidadChange,
}: EntregaVentaEditorProps) {
  const habilitado = items.some((item) => item.productoSucursalId && item.cantidad > 0);
  const total = items.reduce((sum, item) => sum + (item.productoSucursalId ? item.cantidad : 0), 0);

  return (
    <PanelStock
      titulo="Entrega"
      etiquetaModos="Modo de entrega"
      modos={modos}
      modo={modo}
      onModoChange={onModoChange}
      mensajeSinProductos={habilitado ? undefined : 'Agregá un producto para definir la entrega.'}
    >
      {modo === 'completa' && (
        <p className={styles.hint}>
          {total} {total === 1 ? 'unidad' : 'unidades'}{sucursalNombre && ` desde ${sucursalNombre}`}
        </p>
      )}
      {modo === 'porProducto' && (
        <table className={`${stockStyles.tabla} ${stockStyles.tablaEntrega}`} aria-label="Entrega por producto">
          <colgroup>
            <col />
            <col className={stockStyles.colUnidades} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Producto</th>
              <th scope="col" className={stockStyles.encabezadoUnidades}>Unidades</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, indice) => {
              if (!item.productoSucursalId || item.cantidad <= 0) return null;
              const nombre = item.productoNombre || `Producto ${indice + 1}`;
              const cantidad = item.cantidadImpactadaStock ?? item.cantidad;
              const error = errores[`items.${indice}.impactoStock`];

              return (
                <tr key={indice} className={stockStyles.filaEntrega}>
                  <th scope="row" className={stockStyles.productoInfo}>
                    <span className={styles.opcionNombre}>{nombre}</span>
                    <span className={stockStyles.resumen}>
                      {item.cantidad} en venta
                      <span aria-hidden="true"> · </span>
                      {Math.max(0, item.cantidad - cantidad)} pendientes
                    </span>
                  </th>
                  <td className={stockStyles.unidades}>
                    <input
                      className={styles.inputNumero}
                      type="number"
                      inputMode="numeric"
                      aria-label={`Unidades a entregar, fila ${indice + 1}: ${nombre}`}
                      aria-invalid={Boolean(error)}
                      min={0}
                      max={item.cantidad}
                      step={1}
                      value={cantidad}
                      onChange={(event) => onCantidadChange(indice, Number(event.target.value))}
                    />
                    {error && <p className={styles.errorCampo} role="alert">{error}</p>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </PanelStock>
  );
}
