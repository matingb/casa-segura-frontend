import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OperacionDetalle from './OperacionDetalle';
import { useOperacionDetalle } from '../../_hooks/useOperacionDetalle';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('../../_hooks/useOperacionDetalle', () => ({
  useOperacionDetalle: vi.fn(),
}));

vi.mock('../../../../../lib/api/operaciones.client', () => ({
  operacionesClient: {
    cancelar: vi.fn(),
    eliminarPago: vi.fn(),
  },
}));

vi.mock('../../../../../context/ToastContext', () => ({
  useToast: () => ({ showError: vi.fn(), showSuccess: vi.fn() }),
}));

describe('OperacionDetalle', () => {
  const reload = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useOperacionDetalle).mockReturnValue({
      operacion: {
        id: 'op-1',
        fecha: '2026-09-14T12:00:00Z',
        tipoId: 'tipo-venta',
        tipoNombre: 'Venta',
        usuarioNombre: 'Operador',
        sucursalId: 'sucursal-1',
        sucursalNombre: 'Central',
        total: 1000,
        montoPagado: 250,
        saldoPendiente: 750,
        estadoFinanciero: 'PARCIAL',
        movimientosRegistrados: true,
        items: [],
        cuentas: [{
          id: 'pago-1',
          cuentaFinancieraId: 'cuenta-1',
          cuentaNombre: 'Efectivo',
          porcentaje: 25,
          monto: 250,
        }],
      },
      isLoading: false,
      error: null,
      reload,
    });
  });

  it('conserva el historial y permite terminar de cobrar una operación bloqueada', () => {
    render(<OperacionDetalle operacionId="op-1" />);

    expect(screen.getByText('Efectivo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar cobro' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /eliminar cobro/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar operación' })).not.toBeInTheDocument();
  });
});
