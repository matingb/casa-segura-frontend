'use client';

import { useState } from 'react';
import { cuentaFinancieraClient } from '../../../../../lib/api/cuenta-financiera.client';
import ConfirmActionModal from '../../../../../components/ui/ConfirmActionModal/ConfirmActionModal';
import Badge from '../../../../../components/ui/Badge/Badge';
import { useToast } from '../../../../../context/ToastContext';
import { Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Card from '../../../../../components/ui/Card/Card';
import Button from '../../../../../components/ui/Button/Button';
import Table, { TableColumn } from '../../../../../components/ui/Table/Table';
import { MovimientoCuenta } from '../../../../../lib/types/MovimientoCuenta';
import { useCuentaDetalle } from '../../_hooks/useCuentaDetalle';
import { formatFecha, formatMonto, formatPorcentaje } from '../../../../../lib/utils/formatters';
import { esEgresoMovimiento, montoConSignoMovimiento } from '../../../../../lib/utils/movimientos';
import styles from './CuentaDetalle.module.css';

interface CuentaDetalleProps {
  cuentaId: string;
}

export default function CuentaDetalle({ cuentaId }: CuentaDetalleProps) {
  const router = useRouter();
  const { cuenta, movimientos, isLoading, error, reload } = useCuentaDetalle(cuentaId);

  const { showError, showSuccess } = useToast();
  const [confirmar, setConfirmar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const cambiarEstado = async () => {
    if (!cuenta || guardando) return;
    const activa = cuenta.activa === false;
    setGuardando(true);
    try {
      await cuentaFinancieraClient.actualizar(cuenta.id, { activa });
      showSuccess(activa ? 'Cuenta habilitada.' : 'Cuenta desactivada.');
      setConfirmar(false);
      await reload();
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'No se pudo cambiar el estado de la cuenta.');
    } finally {
      setGuardando(false);
    }
  };

  const columns: TableColumn<MovimientoCuenta>[] = [
    {
      key: 'fecha',
      header: 'Fecha',
      render: (m) => <span className={styles.fechaCell}>{formatFecha(m.fecha)}</span>,
    },
    {
      key: 'descripcion',
      header: 'Descripción',
      render: (m) => (
        <div className={styles.descripcionCell}>
          <span className={styles.descripcionText}>{m.descripcion || '—'}</span>
          {m.operacionId && (
            <Link
              href={`/operaciones/${m.operacionId}`}
              className={styles.operacionLink}
              title={`Ver detalle de operación (${m.operacionId})`}
            >
              Ver operación →
            </Link>
          )}
        </div>
      ),
    },

    {
      key: 'monto',
      header: 'Monto',
      align: 'right',
      render: (m) => {
        const esEgreso = esEgresoMovimiento(m.tipo);
        return (
          <span className={`${styles.montoCell} ${esEgreso ? styles.montoEgreso : styles.montoIngreso}`}>
            {formatMonto(montoConSignoMovimiento(m.monto, m.tipo))}
          </span>
        );
      },
    },
  ];


  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loadingWrapper}>
          <span className={styles.loadingSpinner} />
          <p className={styles.loadingText}>Cargando información de la cuenta...</p>
        </div>
      </div>
    );
  }

  if (error || !cuenta) {
    return (
      <div className={styles.page}>
        <div className={styles.header}>
          <button
            type="button"
            className={styles.backLink}
            onClick={() => router.push('/cuentas-financieras')}
          >
            ← Volver a cuentas financieras
          </button>
        </div>
        {error ? (
          <div className={styles.errorBanner} role="alert">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => reload()}>
              Reintentar
            </Button>
          </div>
        ) : (
          <div className={styles.notFoundWrapper}>
            <p className={styles.notFoundTitle}>Cuenta financiera no encontrada</p>
            <Button variant="primary" onClick={() => router.push('/cuentas-financieras')}>
              Volver al listado
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <button
            type="button"
            className={styles.backLink}
            onClick={() => router.push('/cuentas-financieras')}
          >
            ← Volver a cuentas financieras
          </button>
          <h1 className={styles.title}>{cuenta.nombre}</h1>
          {cuenta.activa === false && <Badge variant="neutral">Desactivada</Badge>}
        </div>
        <div className={styles.headerActions}>
          <Button variant="secondary" onClick={() => setConfirmar(true)}>
            {cuenta.activa === false ? 'Habilitar cuenta' : 'Desactivar cuenta'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => router.push(`/cuentas-financieras/${cuenta.id}/editar`)}
          >
            <Pencil size={15} aria-hidden="true" />
            Editar cuenta
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className={styles.summaryRow}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Saldo actual</span>
          <span
            className={`${styles.summaryValue} ${
              cuenta.saldoActual >= 0 ? styles.montoPositivo : styles.montoNegativo
            }`}
          >
            {formatMonto(cuenta.saldoActual)}
          </span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Saldo inicial</span>
          <span className={styles.summaryValue}>{formatMonto(cuenta.saldoInicial)}</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>% Extra</span>
          <span className={styles.summaryValue}>{formatPorcentaje(cuenta.porcentajeExtra)}</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Total movimientos</span>
          <span className={styles.summaryValue}>{movimientos.length}</span>
        </div>
      </div>

      {/* Movements Table */}
      <Card title="Historial de movimientos">
        <Table
          columns={columns}
          data={movimientos}
          getRowKey={(m) => m.id}
          emptyMessage="No hay movimientos registrados para esta cuenta financiera."
        />
      </Card>
      {confirmar && <ConfirmActionModal
        title={cuenta.activa === false ? 'Habilitar cuenta' : 'Desactivar cuenta'}
        description={cuenta.activa === false ? 'La cuenta quedará disponible para nuevos movimientos.'
          : 'La cuenta se ocultará de los selectores de nuevos movimientos y conservará su historial.'}
        confirmLabel={cuenta.activa === false ? 'Habilitar' : 'Desactivar'}
        isConfirming={guardando}
        onConfirm={cambiarEstado}
        onClose={() => setConfirmar(false)}
      />}
    </div>
  );
}
