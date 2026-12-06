import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RegionSelector from './RegionSelector';
import type { ListaPreciosClienteEstado } from '../ListaPreciosCliente/useListaPreciosCliente';

const mocks = vi.hoisted(() => ({
  obtenerPorSucursal: vi.fn(),
  asignarRegion: vi.fn(),
  quitarRegion: vi.fn(),
  showSuccess: vi.fn(),
  showError: vi.fn(),
}));

vi.mock('../../../../../lib/api/region.client', () => ({
  regionClient: {
    obtenerPorSucursal: mocks.obtenerPorSucursal,
  },
}));
vi.mock('../../../../../lib/api/cliente-descuento.client', () => ({
  clienteDescuentoClient: {
    asignarRegion: mocks.asignarRegion,
    quitarRegion: mocks.quitarRegion,
  },
}));
vi.mock('../../../../../context/ToastContext', () => ({
  useToast: () => ({ showSuccess: mocks.showSuccess, showError: mocks.showError }),
}));

const listaStub = {
  sucursalId: 'suc-mza',
  items: [],
} as unknown as ListaPreciosClienteEstado;

describe('RegionSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.asignarRegion.mockResolvedValue({});
  });

  it('autoselecciona la región cuando la sucursal tiene solo una y marca el input como requerido', async () => {
    mocks.obtenerPorSucursal.mockResolvedValue([
      {
        id: 'reg-cuyo',
        tenantId: 't1',
        sucursales: [{ id: 'suc-mza', nombre: 'Mendoza' }],
        nombre: 'Cuyo',
        descuento: 5,
        activo: true,
        puedeModificar: true,
        motivoBloqueo: null,
      },
    ]);

    const onChanged = vi.fn();
    render(
      <RegionSelector
        clienteId="cli-1"
        sucursales={[{ id: 'suc-mza', nombre: 'Mendoza' }]}
        regionesAsignadas={[]}
        lista={listaStub}
        onChanged={onChanged}
      />
    );

    const select = await screen.findByLabelText('Región para Mendoza');
    await waitFor(() => {
      expect(select).toHaveValue('reg-cuyo');
    });
    expect(select).toBeRequired();

    const btnAsignar = screen.getByRole('button', { name: 'Asignar' });
    expect(btnAsignar).not.toBeDisabled();
    fireEvent.click(btnAsignar);

    await waitFor(() => {
      expect(mocks.asignarRegion).toHaveBeenCalledWith('cli-1', {
        sucursal_id: 'suc-mza',
        region_id: 'reg-cuyo',
      });
    });
  });

  it('cuando la sucursal tiene más de una región, no autoselecciona y exige elegir una', async () => {
    mocks.obtenerPorSucursal.mockResolvedValue([
      {
        id: 'reg-1',
        tenantId: 't1',
        sucursales: [{ id: 'suc-cen', nombre: 'Central' }],
        nombre: 'CABA',
        descuento: 2,
        activo: true,
        puedeModificar: true,
        motivoBloqueo: null,
      },
      {
        id: 'reg-2',
        tenantId: 't1',
        sucursales: [{ id: 'suc-cen', nombre: 'Central' }],
        nombre: 'Zona Sur',
        descuento: 3,
        activo: true,
        puedeModificar: true,
        motivoBloqueo: null,
      },
    ]);

    render(
      <RegionSelector
        clienteId="cli-1"
        sucursales={[{ id: 'suc-cen', nombre: 'Central' }]}
        regionesAsignadas={[]}
        lista={listaStub}
        onChanged={vi.fn()}
      />
    );

    const select = await screen.findByLabelText('Región para Central');
    await waitFor(() => {
      expect(select).not.toBeDisabled();
    });
    expect(select).toHaveValue('');
    expect(select).toBeRequired();
  });
});
