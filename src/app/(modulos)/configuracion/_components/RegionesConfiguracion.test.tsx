import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RegionesConfiguracion from './RegionesConfiguracion';

const mocks = vi.hoisted(() => ({
  obtenerTodas: vi.fn(),
  actualizar: vi.fn(),
  crear: vi.fn(),
  eliminar: vi.fn(),
  showSuccess: vi.fn(),
  showError: vi.fn(),
  sucursales: [
    { id: 'suc-mza', nombre: 'Mendoza', activo: true },
    { id: 'suc-sjn', nombre: 'San Juan', activo: true },
  ],
}));

vi.mock('../../../../lib/api/region.client', () => ({
  regionClient: {
    obtenerTodas: mocks.obtenerTodas,
    actualizar: mocks.actualizar,
    crear: mocks.crear,
    eliminar: mocks.eliminar,
  },
}));
vi.mock('../../../../context/ToastContext', () => ({
  useToast: () => ({ showSuccess: mocks.showSuccess, showError: mocks.showError }),
}));
vi.mock('../../../../context/SucursalContext', () => ({
  useSucursales: () => ({ sucursales: mocks.sucursales, isLoading: false }),
}));

describe('RegionesConfiguracion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.obtenerTodas.mockResolvedValue([
      {
        id: 'reg-cuyo',
        tenantId: 't1',
        nombre: 'Cuyo',
        descuento: 5,
        activo: true,
        puedeModificar: true,
        motivoBloqueo: null,
        sucursales: [
          { id: 'suc-mza', nombre: 'Mendoza' },
          { id: 'suc-sjn', nombre: 'San Juan' },
        ],
      },
    ]);
  });

  it('muestra un mensaje de bloqueo si se intenta quitar una sucursal que tiene clientes asignados', async () => {
    const mensajeBloqueo =
      'No se puede quitar de la región: Mendoza (2 clientes). Esos clientes tienen asignada esta región en ese punto de venta; cambiales la región primero.';
    mocks.actualizar.mockRejectedValueOnce(new Error(mensajeBloqueo));

    render(<RegionesConfiguracion />);

    const btnEditar = await screen.findByRole('button', { name: 'Editar Cuyo' });
    fireEvent.click(btnEditar);

    fireEvent.click(screen.getByRole('button', { name: 'Quitar Mendoza' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar región' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(mensajeBloqueo);
    expect(mocks.showError).toHaveBeenCalledWith(mensajeBloqueo);
    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Formulario de región' })).toBeInTheDocument();
    });
  });
});
