import type { ReactNode } from 'react';
import styles from './PagoEditor.module.css';
import stockStyles from './StockCompraEditor.module.css';

interface PanelStockProps<Modo extends string> {
  titulo: string;
  etiquetaModos: string;
  modos: readonly { id: Modo; nombre: string; detalle: string }[];
  modo: Modo;
  onModoChange: (modo: Modo) => void;
  mensajeSinProductos?: string;
  children?: ReactNode;
}

export default function PanelStock<Modo extends string>({
  titulo, etiquetaModos, modos, modo, onModoChange, mensajeSinProductos, children,
}: PanelStockProps<Modo>) {
  return (
    <section className={styles.wrapper} aria-label={titulo}>
      <h3 className={styles.title}>{titulo}</h3>
      {mensajeSinProductos ? (
        <p className={styles.hint}>{mensajeSinProductos}</p>
      ) : (
        <>
          <div className={`${styles.modos} ${stockStyles.modos}`} role="group" aria-label={etiquetaModos}>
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
          {children}
        </>
      )}
    </section>
  );
}
