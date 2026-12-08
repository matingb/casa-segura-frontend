import PedidosReposicionWorkspace from './_components/PedidosReposicionWorkspace/PedidosReposicionWorkspace';
import styles from './pedidos-reposicion.module.css';

export default function PedidosReposicionPage() {
  return (
    <div className={styles.page}>
      <PedidosReposicionWorkspace />
    </div>
  );
}
