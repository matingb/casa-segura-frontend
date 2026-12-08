'use client';

import { useEffect, useMemo, useState } from 'react';
import Modal from '../../../../../components/ui/Modal/Modal';
import Button from '../../../../../components/ui/Button/Button';
import type {
  CantidadLineaInput,
  PedidoReposicion,
} from '../../../../../lib/types/PedidoReposicion';
import styles from './CantidadLineasModal.module.css';

export type ModoCantidadLineas = 'enviar' | 'recibir' | 'liberar';

interface CantidadLineasModalProps {
  abierto: boolean;
  modo: ModoCantidadLineas;
  pedido: PedidoReposicion | null;
  submitting: boolean;
  onClose: () => void;
  onConfirmar: (pedidoId: string, items: CantidadLineaInput[]) => Promise<void> | void;
}

export default function CantidadLineasModal({
  abierto,
  modo,
  pedido,
  submitting,
  onClose,
  onConfirmar,
}: CantidadLineasModalProps) {
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const lineasElegibles = useMemo(() => {
    if (!pedido?.items) return [];
    return pedido.items
      .map((item) => {
        const maximo =
          modo === 'recibir'
            ? item.desgloseEstados.enviado
            : item.desgloseEstados.sinEnviar;
        return { item, maximo };
      })
      .filter((x) => x.maximo > 0);
  }, [pedido, modo]);

  useEffect(() => {
    if (!abierto || !pedido) return;
    setError(null);
    const inicial: Record<string, string> = {};
    for (const { item, maximo } of lineasElegibles) {
      inicial[item.id] = String(maximo);
    }
    setCantidades(inicial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, pedido?.id, modo]);

  if (!abierto || !pedido) return null;

  const textos = {
    enviar: {
      titulo: `Armar Remito de Envío · ${pedido.numero}`,
      ayuda:
        'Elegí la cantidad exacta a despachar por línea (remito parcial o total). Se descontará del stock reservado de Casa Central y pasará a En tránsito.',
      colDisponible: 'Reservado sin enviar',
      colInput: 'A enviar',
      boton: 'Confirmar envío',
    },
    recibir: {
      titulo: `Confirmar Recepción · ${pedido.numero}`,
      ayuda:
        'Confirmá cuántas unidades ingresaron físicamente al punto de venta. Si recibís una parte, el saldo restante seguirá en tránsito sin requerir motivos ni incidencias.',
      colDisponible: 'En tránsito',
      colInput: 'Recibido ahora',
      boton: 'Confirmar recepción',
    },
    liberar: {
      titulo: `Liberar Reserva Pre-Envío · ${pedido.numero}`,
      ayuda:
        'Las unidades liberadas volverán inmediatamente al Stock disponible de Casa Central y reaparecerán pendientes en la pestaña Compras.',
      colDisponible: 'Reservado sin enviar',
      colInput: 'A liberar',
      boton: 'Liberar stock',
    },
  }[modo];

  const totalSeleccionado = lineasElegibles.reduce(
    (sum, { item }) => sum + Math.max(0, Math.floor(Number(cantidades[item.id] || 0))),
    0
  );

  const completarTodo = () => {
    const prox: Record<string, string> = {};
    for (const { item, maximo } of lineasElegibles) prox[item.id] = String(maximo);
    setCantidades(prox);
    setError(null);
  };

  const limpiarTodo = () => {
    const prox: Record<string, string> = {};
    for (const { item } of lineasElegibles) prox[item.id] = '0';
    setCantidades(prox);
    setError(null);
  };

  const handleConfirmar = async () => {
    setError(null);
    const resultado: CantidadLineaInput[] = [];

    for (const { item, maximo } of lineasElegibles) {
      const raw = cantidades[item.id] ?? '0';
      const num = raw === '' ? 0 : Number(raw);
      if (!Number.isInteger(num) || num < 0) {
        setError(`La cantidad de ${item.productoNombre} debe ser un entero mayor o igual a 0.`);
        return;
      }
      if (num > maximo) {
        setError(
          `La cantidad de ${item.productoNombre} (${num} u.) no puede superar las ${maximo} u. disponibles.`
        );
        return;
      }
      if (num > 0) {
        resultado.push({ lineaId: item.id, cantidad: num });
      }
    }

    if (resultado.length === 0) {
      setError('Ingresá al menos 1 unidad en alguna línea para continuar.');
      return;
    }

    await onConfirmar(pedido.id, resultado);
  };

  return (
    <Modal
      title={textos.titulo}
      size="wide"
      onClose={onClose}
      footer={
        <div className={styles.footerWrap}>
          <span className={styles.totalLabel}>
            Total seleccionado: <strong>{totalSeleccionado} u.</strong>
          </span>
          <div className={styles.footerActions}>
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => void handleConfirmar()}
              disabled={submitting}
            >
              {submitting ? 'Procesando...' : textos.boton}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.body}>
        <p className={styles.helper}>{textos.ayuda}</p>

        <div className={styles.quickRow}>
          <button type="button" className={styles.quickBtn} onClick={completarTodo}>
            Completar máximo
          </button>
          <button type="button" className={styles.quickBtn} onClick={limpiarTodo}>
            Poner en 0
          </button>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Producto</th>
                <th className={styles.numCol}>Solicitado</th>
                <th className={styles.numCol}>{textos.colDisponible}</th>
                <th className={styles.numCol}>{textos.colInput}</th>
              </tr>
            </thead>
            <tbody>
              {lineasElegibles.map(({ item, maximo }) => (
                <tr key={item.id}>
                  <td>
                    <div className={styles.prodName}>{item.productoNombre}</div>
                    <div className={styles.prodCode}>{item.productoCodigo}</div>
                  </td>
                  <td className={styles.numCol}>{item.cantidad} u.</td>
                  <td className={styles.numCol}>{maximo} u.</td>
                  <td className={styles.numCol}>
                    <input
                      type="number"
                      min={0}
                      max={maximo}
                      step={1}
                      aria-label={`${textos.colInput} de ${item.productoNombre}`}
                      value={cantidades[item.id] ?? '0'}
                      onChange={(e) => {
                        setError(null);
                        setCantidades((prev) => ({ ...prev, [item.id]: e.target.value }));
                      }}
                      className={styles.qtyInput}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {error && (
          <div className={styles.errorBox} role="alert">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
