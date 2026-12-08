'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Filter } from 'lucide-react';
import type { EstadoLogisticoPedido } from '../../../../../lib/types/PedidoReposicion';
import {
  ESTADOS_FILTRO_PEDIDO,
  ETIQUETA_ESTADO_LOGISTICO,
} from '../../_lib/logicaReposicion';
import styles from './FiltroEstadosDropdown.module.css';

interface FiltroEstadosDropdownProps {
  seleccionados: EstadoLogisticoPedido[];
  onChange: (nuevos: EstadoLogisticoPedido[]) => void;
}

export default function FiltroEstadosDropdown({
  seleccionados,
  onChange,
}: FiltroEstadosDropdownProps) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [abierto]);

  const toggleEstado = (estado: EstadoLogisticoPedido) => {
    if (seleccionados.includes(estado)) {
      onChange(seleccionados.filter((e) => e !== estado));
    } else {
      onChange([...seleccionados, estado]);
    }
  };

  return (
    <div className={styles.wrapper} ref={ref}>
      <button
        type="button"
        onClick={() => setAbierto((prev) => !prev)}
        aria-expanded={abierto}
        className={`${styles.trigger} ${seleccionados.length > 0 ? styles.triggerActive : ''}`}
      >
        <Filter size={15} aria-hidden="true" />
        <span>Estados</span>
        {seleccionados.length > 0 && (
          <span className={styles.badgeCount}>{seleccionados.length}</span>
        )}
        <ChevronDown size={15} aria-hidden="true" />
      </button>

      {abierto && (
        <div className={styles.popover} role="group" aria-label="Filtrar por estados del pedido">
          <div className={styles.popoverHeader}>
            <span>Estados</span>
            {seleccionados.length > 0 && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => onChange([])}
              >
                Todos
              </button>
            )}
          </div>

          {ESTADOS_FILTRO_PEDIDO.map((estado) => (
            <label key={estado} className={styles.optionRow}>
              <span className={styles.optionLeft}>
                <input
                  type="checkbox"
                  checked={seleccionados.includes(estado)}
                  onChange={() => toggleEstado(estado)}
                />
                <span>{ETIQUETA_ESTADO_LOGISTICO[estado]}</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
