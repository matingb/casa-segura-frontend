'use client';

import { useRef } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import IconButton from '../../../../../components/ui/IconButton/IconButton';
import type { Sucursal } from '../../../../../lib/api/sucursal.client';
import type { CompraStockDestino, OperacionItemInput } from '../../../../../lib/types/OperacionCrear';
import type { ModoStockCompra } from './stock-compra';
import styles from './PagoEditor.module.css';
import stockStyles from './StockCompraEditor.module.css';

const modos = [
  { id: 'unica', nombre: 'Una sola sucursal', detalle: 'Recibí toda la compra en un destino' },
  { id: 'porProducto', nombre: 'Por producto', detalle: 'Elegí destinos y cantidades por producto' },
  { id: 'pendiente', nombre: 'No recibir ahora', detalle: 'El stock queda pendiente de recepción' },
] as const;

const SIN_DESTINO: CompraStockDestino = { sucursalId: '' };

interface StockCompraEditorProps {
  items: OperacionItemInput[];
  sucursales: Sucursal[];
  cargandoSucursales: boolean;
  errorSucursales: string | null;
  modo: ModoStockCompra;
  sucursalUnica: string;
  error?: string;
  onModoChange: (modo: ModoStockCompra) => void;
  onSucursalUnicaChange: (sucursalId: string) => void;
  onDestinosChange: (indice: number, destinos: CompraStockDestino[]) => void;
}

export default function StockCompraEditor({
  items, sucursales, cargandoSucursales, errorSucursales, modo, sucursalUnica, error,
  onModoChange, onSucursalUnicaChange, onDestinosChange,
}: StockCompraEditorProps) {
  const destinoAEnfocar = useRef<{ item: number; destino: number } | null>(null);
  const habilitado = items.some((item) => item.productoId && item.cantidad > 0);
  const total = items.reduce((sum, item) => sum + (item.productoId ? item.cantidad : 0), 0);

  return (
    <section className={styles.wrapper} aria-label="Stock">
      <h3 className={styles.title}>Stock</h3>
      {!habilitado && <p className={styles.hint}>Agregá un producto para definir dónde recibirlo.</p>}
      {habilitado && (
        <>
          <div className={`${styles.modos} ${stockStyles.modos}`} role="group" aria-label="Modo de recepción">
            {modos.map(({ id, nombre, detalle }) => (
              <button
                key={id}
                type="button"
                className={modo === id ? styles.modoActivo : styles.modo}
                onClick={() => onModoChange(id)}
                aria-pressed={modo === id}
              >
                <span className={styles.modoNombre}>{nombre}</span>
                <span className={styles.modoDetalle}>{detalle}</span>
              </button>
            ))}
          </div>

          {modo !== 'pendiente' && cargandoSucursales && <p className={styles.hint}>Cargando sucursales…</p>}
          {modo !== 'pendiente' && !cargandoSucursales && sucursales.length === 0 && (
            <p className={styles.hint}>{errorSucursales ?? 'No hay sucursales disponibles para recibir stock.'}</p>
          )}

          {modo === 'unica' && !cargandoSucursales && sucursales.length > 0 && (
            <div className={styles.opciones} role="group" aria-label="Sucursal de recepción">
              {sucursales.map((sucursal) => {
                const elegida = sucursal.id === sucursalUnica;
                return (
                  <button
                    key={sucursal.id}
                    type="button"
                    className={elegida ? styles.opcionActiva : styles.opcion}
                    aria-pressed={elegida}
                    onClick={() => onSucursalUnicaChange(sucursal.id)}
                  >
                    <span className={styles.opcionIzquierda}>
                      <span className={elegida ? styles.checkActivo : styles.checkInactivo} aria-hidden="true">
                        {elegida && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span className={styles.opcionNombre}>{sucursal.nombre}</span>
                    </span>
                    <span className={styles.opcionTotal}>{total} {total === 1 ? 'unidad' : 'unidades'}</span>
                  </button>
                );
              })}
            </div>
          )}

          {modo === 'porProducto' && !cargandoSucursales && sucursales.length > 0 && (
            <table className={stockStyles.tabla} aria-label="Destinos por producto">
              <colgroup>
                <col />
                <col className={stockStyles.colSucursal} />
                <col className={stockStyles.colUnidades} />
                <col className={stockStyles.colAcciones} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Producto</th>
                  <th scope="col">Sucursal de recepción</th>
                  <th scope="col" className={stockStyles.encabezadoUnidades}>Unidades</th>
                  <th scope="col" aria-label="Acciones" />
                </tr>
              </thead>
              {items.map((item, indice) => {
                if (!item.productoId || item.cantidad <= 0) return null;
                const nombre = item.productoNombre || 'Producto';
                const destinos = item.destinosStock ?? [];
                const filas = destinos.length ? destinos : [SIN_DESTINO];
                const asignadas = destinos.reduce((sum, fila) => sum + (fila.sucursalId ? fila.cantidad ?? 0 : 0), 0);
                const disponibles = item.cantidad - asignadas;
                const puedeAgregar = destinos.length > 0 && destinos.length < sucursales.length
                  && destinos.every((destino) => destino.sucursalId);
                const cambiarDestino = (posicion: number, destino: CompraStockDestino) => {
                  const nuevasFilas = filas.map((fila, i) => i === posicion ? destino : fila);
                  onDestinosChange(indice, nuevasFilas.length === 1 && !destino.sucursalId ? [] : nuevasFilas);
                };

                return (
                  <tbody key={`${indice}-${item.productoId}`} className={stockStyles.producto}>
                    {filas.map((destino, posicion) => {
                      const maximo = Math.max(0, disponibles + (destino.cantidad ?? 0));
                      return (
                        <tr key={posicion} className={stockStyles.filaDestino}>
                          {posicion === 0 && (
                            <th scope="rowgroup" rowSpan={filas.length} className={stockStyles.productoInfo}>
                              <span className={styles.opcionNombre}>{nombre}</span>
                              <span className={stockStyles.resumen}>
                                {item.cantidad} compradas
                                <span aria-hidden="true"> · </span>
                                <span className={disponibles < 0 ? stockStyles.exceso : undefined}>
                                  {disponibles < 0 ? `${-disponibles} de más` : `${disponibles} pendientes`}
                                </span>
                              </span>
                            </th>
                          )}
                          <td className={stockStyles.sucursal}>
                            <select
                              className={`${styles.selectCuenta} ${stockStyles.selectSucursal}`}
                              ref={(select) => {
                                if (select && destinoAEnfocar.current?.item === indice
                                    && destinoAEnfocar.current.destino === posicion) {
                                  destinoAEnfocar.current = null;
                                  select.focus();
                                }
                              }}
                              value={destino.sucursalId}
                              aria-label={`Sucursal para ${nombre}, destino ${posicion + 1}`}
                              onChange={(event) => {
                                const sucursalId = event.target.value;
                                cambiarDestino(posicion, {
                                  sucursalId,
                                  cantidad: sucursalId ? destino.cantidad ?? (maximo || undefined) : undefined,
                                });
                              }}
                            >
                              <option value="">Elegir sucursal</option>
                              {sucursales.map((sucursal) => (
                                <option
                                  key={sucursal.id}
                                  value={sucursal.id}
                                  disabled={destinos.some((d, i) => i !== posicion && d.sucursalId === sucursal.id)}
                                >
                                  {sucursal.nombre}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className={stockStyles.unidades}>
                            <input
                              className={styles.inputNumero}
                              type="number"
                              inputMode="numeric"
                              aria-label={`Unidades para ${nombre}, destino ${posicion + 1}`}
                              placeholder="Unid."
                              min={1}
                              step={1}
                              max={maximo}
                              disabled={!destino.sucursalId}
                              value={destino.cantidad ?? ''}
                              onChange={(event) => cambiarDestino(posicion, {
                                ...destino,
                                cantidad: event.target.value === '' ? undefined : Number(event.target.value),
                              })}
                            />
                          </td>
                          <td className={stockStyles.acciones}>
                            <div className={stockStyles.botones}>
                              {puedeAgregar && posicion === filas.length - 1 && (
                                <IconButton
                                  icon={<Plus size={15} aria-hidden="true" />}
                                  label="Agregar destino"
                                  aria-label={`Agregar destino para ${nombre}`}
                                  onClick={() => {
                                    destinoAEnfocar.current = { item: indice, destino: destinos.length };
                                    onDestinosChange(indice, [...destinos, SIN_DESTINO]);
                                  }}
                                />
                              )}
                              {destinos.length > 0 && (
                                <IconButton
                                  icon={<Trash2 size={15} aria-hidden="true" />}
                                  label={`Quitar destino ${posicion + 1} de ${nombre}`}
                                  variant="danger"
                                  onClick={() => {
                                    destinoAEnfocar.current = { item: indice, destino: Math.max(0, posicion - 1) };
                                    onDestinosChange(indice, destinos.filter((_, i) => i !== posicion));
                                  }}
                                />
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                );
              })}
            </table>
          )}

          {error && <p className={styles.errorBloque} role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
