'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { operacionesClient } from '../../../../lib/api/operaciones.client';
import type { OperacionDetalle } from '../../../../lib/types/OperacionDetalle';
import { OperacionCrearInput } from '../../../../lib/types/OperacionCrear';
import { useToast } from '../../../../context/ToastContext';
import { CatalogoApiError } from '../../../../lib/api/cotizacion.client';
import { notificarCotizacionSucursal } from '../../../../lib/api/sucursal.client';

interface UseOperacionCrearResult {
  submitting: boolean;
  error: string | null;
  crear: (input: OperacionCrearInput) => Promise<void>;
}

export interface EdicionOperacion {
  operacion: OperacionDetalle;
  convertir?: boolean;
}

export function useOperacionCrear(edicion?: EdicionOperacion): UseOperacionCrearResult {
  const router = useRouter();
  const { showError, showSuccess } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const crear = useCallback(
    async (input: OperacionCrearInput) => {
      setSubmitting(true);
      setError(null);
      try {
        const operacion = edicion
          ? await operacionesClient.guardarCambios(edicion.operacion.id, edicion.operacion.revision ?? 1, input, edicion.convertir === true)
          : await operacionesClient.crear(input);
        showSuccess(operacion.esPresupuesto ? 'Presupuesto guardado.' : 'Operación guardada.');
        router.push(`/operaciones/${operacion.id}`);
      } catch (err) {
        if (err instanceof CatalogoApiError && err.code === 'COTIZACION_CAMBIO' && input.tipo !== 'compra' && input.sucursalId) notificarCotizacionSucursal(input.sucursalId);
        showError(err instanceof Error ? err.message : 'No se pudo registrar la operación. Intenta nuevamente.');
        if (!(err instanceof CatalogoApiError)) console.error('[useOperacionCrear] Error creando operación:', err);
        setError(err instanceof Error ? err.message : 'Error al crear la operación');
      } finally {
        setSubmitting(false);
      }
    },
    [router, showError, showSuccess, edicion]
  );

  return { submitting, error, crear };
}
