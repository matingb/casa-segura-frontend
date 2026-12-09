import type { NivelUrgencia } from '../../../../../lib/types/PedidoReposicion';
import { ETIQUETA_URGENCIA } from '../../_lib/logicaReposicion';
import styles from './UrgenciaTag.module.css';

/**
 * Punto + texto. Solo Crítica y Alta llevan color; Media y Baja quedan en gris
 * para que lo urgente se distinga a simple vista.
 */
export default function UrgenciaTag({ urgencia }: { urgencia: NivelUrgencia }) {
  const destacada = urgencia === 'critica' || urgencia === 'alta';
  return (
    <span className={`${styles.tag} ${destacada ? styles.destacada : ''}`}>
      <span className={`${styles.punto} ${styles[urgencia]}`} aria-hidden="true" />
      {ETIQUETA_URGENCIA[urgencia]}
    </span>
  );
}
