'use client';

import { useEffect, useRef } from 'react';
import { CheckCircle2 } from 'lucide-react';
import Button from '../../../../../components/ui/Button/Button';
import type {
  DemandaProductoCompras,
  NivelUrgencia,
} from '../../../../../lib/types/PedidoReposicion';
import { formatFecha } from '../../../../../lib/utils/formatters';
import { ETIQUETA_URGENCIA } from '../../_lib/logicaReposicion';
import styles from './ComprasAgregadasTabla.module.css';

interface ComprasAgregadasTablaProps {
  items: DemandaProductoCompras[];
  seleccionadosIds: string[];
  onToggleProducto: (productoId: string) => void;
  onToggleTodos: (productoIds: string[]) => void;
  onVerPedidos: () => void;
}

function claseUrgencia(urgencia: NivelUrgencia): string {
  switch (urgencia) {
    case 'critica':
      return styles.urgCritica;
    case 'alta':
      return styles.urgAlta;
    case 'media':
      return styles.urgMedia;
    case 'baja':
      return styles.urgBaja;
  }
}

export default function ComprasAgregadasTabla({
  items,
  seleccionadosIds,
  onToggleProducto,
  onToggleTodos,
  onVerPedidos,
}: ComprasAgregadasTablaProps) {
  const selectAllRef = useRef<HTMLInputElement>(null);
  const setSeleccionados = new Set(seleccionadosIds);
  const idsVisibles = items.map((i) => i.productoId);
  const cantSeleccionados = idsVisibles.filter((id) => setSeleccionados.has(id)).length;
  const todosSeleccionados = idsVisibles.length > 0 && cantSeleccionados === idsVisibles.length;
  const algunosSeleccionados = cantSeleccionados > 0 && !todosSeleccionados;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = algunosSeleccionados;
    }
  }, [algunosSeleccionados]);

  if (items.length === 0) {
    return (
      <div className={styles.emptyState}>
        <CheckCircle2 size={30} color="#15803d" />
        <p className={styles.emptyTitle}>No quedan productos pendientes en Compras.</p>
        <Button variant="secondary" onClick={onVerPedidos}>
          Ver pedidos
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.checkCol}>
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={todosSeleccionados}
                onChange={() => onToggleTodos(idsVisibles)}
                aria-label="Seleccionar todos los productos pendientes"
              />
            </th>
            <th>Producto</th>
            <th>Pedidos pendientes</th>
            <th className={styles.numCol}>Solicitado</th>
            <th className={styles.numCol}>Stock disponible (Central)</th>
            <th className={styles.numCol}>A comprar</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const seleccionado = setSeleccionados.has(item.productoId);
            const tieneFaltante = item.faltante > 0;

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
                    {item.productoModelo ? ` (${item.productoModelo})` : ''}
                  </div>
                </td>

                <td>
                  <div className={styles.ordersSummary}>
                    <span className={styles.ordersCount}>
                      {item.cantidadPedidos} {item.cantidadPedidos === 1 ? 'pedido' : 'pedidos'}
                    </span>
                    <span className={styles.sep}>·</span>
                    <span className={claseUrgencia(item.urgenciaMaxima)}>
                      {ETIQUETA_URGENCIA[item.urgenciaMaxima]}
                    </span>
                  </div>
                  <div className={styles.oldestDate}>
                    Desde {formatFecha(item.fechaMasAntigua)}
                  </div>
                </td>

                <td className={`${styles.numCol} ${styles.boldQty}`}>
                  {item.totalSolicitado} u.
                </td>

                <td className={styles.numCol}>
                  <span
                    className={
                      item.stockCentralDisponible === 0 ? styles.stockZero : styles.stockOk
                    }
                  >
                    {item.stockCentralDisponible} u.
                  </span>
                  {item.stockCentralReservado > 0 && (
                    <span className={styles.reservedSub}>
                      +{item.stockCentralReservado} u. reservadas
                    </span>
                  )}
                </td>

                <td className={styles.numCol}>
                  <span className={tieneFaltante ? styles.shortageWarn : styles.shortageOk}>
                    {item.faltante} u.
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
