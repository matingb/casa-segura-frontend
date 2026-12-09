'use client';

import { useEffect, useRef } from 'react';
import { CheckCircle2 } from 'lucide-react';
import Button from '../../../../../components/ui/Button/Button';
import type { DemandaProductoCompras } from '../../../../../lib/types/PedidoReposicion';
import { formatFecha, formatHace } from '../../../../../lib/utils/formatters';
import UrgenciaTag from '../UrgenciaTag/UrgenciaTag';
import styles from './ComprasAgregadasTabla.module.css';

interface ComprasAgregadasTablaProps {
  items: DemandaProductoCompras[];
  seleccionadosIds: string[];
  onToggleProducto: (productoId: string) => void;
  onToggleTodos: (productoIds: string[]) => void;
  onVerPedidos: () => void;
}

interface GrupoComprasProps {
  titulo: string;
  ayuda: string;
  items: DemandaProductoCompras[];
  conFaltante: boolean;
  seleccionados: Set<string>;
  onToggleProducto: (productoId: string) => void;
  onToggleTodos: (productoIds: string[]) => void;
}

function GrupoCompras({
  titulo,
  ayuda,
  items,
  conFaltante,
  seleccionados,
  onToggleProducto,
  onToggleTodos,
}: GrupoComprasProps) {
  const selectAllRef = useRef<HTMLInputElement>(null);
  const ids = items.map((i) => i.productoId);
  const cantSeleccionados = ids.filter((id) => seleccionados.has(id)).length;
  const todos = ids.length > 0 && cantSeleccionados === ids.length;
  const algunos = cantSeleccionados > 0 && !todos;

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = algunos;
  }, [algunos]);

  return (
    <section className={styles.grupo}>
      <header className={styles.grupoHeader}>
        <span className={styles.grupoTitulo}>{titulo}</span>
        <span className={styles.grupoConteo}>{items.length}</span>
        <span className={styles.grupoAyuda}>{ayuda}</span>
      </header>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.checkCol}>
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={todos}
                  onChange={() => onToggleTodos(ids)}
                  aria-label={`Seleccionar todos: ${titulo}`}
                />
              </th>
              <th>Producto</th>
              <th>Pedidos</th>
              <th className={styles.numCol}>Solicitado</th>
              <th className={styles.numCol}>En Central</th>
              {conFaltante && <th className={styles.numCol}>Falta</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const seleccionado = seleccionados.has(item.productoId);
              return (
                <tr
                  key={item.productoId}
                  onClick={() => onToggleProducto(item.productoId)}
                  className={`${styles.row} ${seleccionado ? styles.rowSelected : ''}`}
                >
                  <td className={styles.checkCol} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={seleccionado}
                      onChange={() => onToggleProducto(item.productoId)}
                      aria-label={`Seleccionar ${item.productoNombre}`}
                    />
                  </td>

                  <td>
                    <div className={styles.prodName}>{item.productoNombre}</div>
                    <div className={styles.prodMeta}>
                      {item.productoCodigo}
                      {item.productoMarca ? ` · ${item.productoMarca}` : ''}
                    </div>
                  </td>

                  <td>
                    <div className={styles.pedidos}>
                      <span>
                        {item.cantidadPedidos} {item.cantidadPedidos === 1 ? 'pedido' : 'pedidos'}
                      </span>
                      <UrgenciaTag urgencia={item.urgenciaMaxima} />
                      <span className={styles.muted} title={formatFecha(item.fechaMasAntigua)}>
                        {formatHace(item.fechaMasAntigua)}
                      </span>
                    </div>
                  </td>

                  <td className={styles.numCol}>{item.totalSolicitado}</td>

                  <td className={styles.numCol}>
                    {item.stockCentralDisponible > 0 ? (
                      item.stockCentralDisponible
                    ) : (
                      <span className={styles.muted}>—</span>
                    )}
                    {item.stockCentralReservado > 0 && (
                      <span className={styles.sub}>+{item.stockCentralReservado} reservadas</span>
                    )}
                  </td>

                  {conFaltante && <td className={`${styles.numCol} ${styles.falta}`}>{item.faltante}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function ComprasAgregadasTabla({
  items,
  seleccionadosIds,
  onToggleProducto,
  onToggleTodos,
  onVerPedidos,
}: ComprasAgregadasTablaProps) {
  if (items.length === 0) {
    return (
      <div className={styles.emptyState}>
        <CheckCircle2 size={28} aria-hidden="true" className={styles.emptyIcon} />
        <p className={styles.emptyTitle}>No quedan productos pendientes en Compras.</p>
        <Button variant="secondary" onClick={onVerPedidos}>
          Ver pedidos
        </Button>
      </div>
    );
  }

  const seleccionados = new Set(seleccionadosIds);
  const conStock = items.filter((i) => i.faltante <= 0);
  const aComprar = items.filter((i) => i.faltante > 0);

  return (
    <div className={styles.grupos}>
      {conStock.length > 0 && (
        <GrupoCompras
          titulo="Se puede cubrir con stock de Central"
          ayuda="Seleccioná y usá Trasladar para reservarlo"
          items={conStock}
          conFaltante={false}
          seleccionados={seleccionados}
          onToggleProducto={onToggleProducto}
          onToggleTodos={onToggleTodos}
        />
      )}
      {aComprar.length > 0 && (
        <GrupoCompras
          titulo="Hay que comprar"
          ayuda="Lo que falta después de usar el stock de Central"
          items={aComprar}
          conFaltante
          seleccionados={seleccionados}
          onToggleProducto={onToggleProducto}
          onToggleTodos={onToggleTodos}
        />
      )}
    </div>
  );
}
