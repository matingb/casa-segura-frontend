import type { DesgloseBucketsPedido } from '../../../../../lib/types/PedidoReposicion';
import { describirAvance } from '../../_lib/logicaReposicion';
import styles from './BarraAvance.module.css';

interface BarraAvanceProps {
  desglose: DesgloseBucketsPedido;
  total: number;
  /** Solo Central ve las unidades en compra; el PDV las ve como pendientes. */
  enCompra?: number;
  esCentral: boolean;
  compacta?: boolean;
}

/**
 * Una barra reemplaza las columnas Asignado / Enviado / Recibido:
 * recibido · en camino · reservado · en compra · sin cubrir (el fondo).
 */
export default function BarraAvance({
  desglose,
  total,
  enCompra,
  esCentral,
  compacta = false,
}: BarraAvanceProps) {
  const compra = esCentral ? Math.max(0, enCompra ?? 0) : 0;
  const base = Math.max(1, total);
  const pct = (n: number) => `${(Math.max(0, n) / base) * 100}%`;
  const descripcion = describirAvance(desglose, enCompra, esCentral).join(' · ');

  return (
    <div
      className={`${styles.barra} ${compacta ? styles.compacta : ''}`}
      role="img"
      aria-label={descripcion || 'Sin avance'}
      title={descripcion}
    >
      <span className={styles.recibido} style={{ width: pct(desglose.recibido) }} />
      <span className={styles.enCamino} style={{ width: pct(desglose.enviado) }} />
      <span className={styles.reservado} style={{ width: pct(desglose.sinEnviar) }} />
      {compra > 0 && <span className={styles.enCompra} style={{ width: pct(compra) }} />}
    </div>
  );
}

/** Referencia de colores, una sola vez arriba de la lista. */
export function LeyendaAvance({ esCentral }: { esCentral: boolean }) {
  return (
    <div className={styles.leyenda} aria-hidden="true">
      <span><i className={styles.recibido} />Recibido</span>
      <span><i className={styles.enCamino} />En camino</span>
      <span><i className={styles.reservado} />{esCentral ? 'Reservado' : 'Preparado'}</span>
      {esCentral && <span><i className={styles.enCompra} />En compra</span>}
      <span><i className={styles.sinCubrir} />{esCentral ? 'Sin cubrir' : 'Pendiente'}</span>
    </div>
  );
}
