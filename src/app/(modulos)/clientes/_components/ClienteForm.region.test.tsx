import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClienteForm from './ClienteForm';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  crear: vi.fn(),
  obtenerParaAdmin: vi.fn(),
  obtenerTodasRegiones: vi.fn(),
  showError: vi.fn(),
  showSuccess: vi.fn(),
  sucursalesContexto: [
    { id: 'suc-mza', nombre: 'Mendoza', activo: true },
    { id: 'suc-ros', nombre: 'Rosario', activo: true },
    { id: 'suc-sfe', nombre: 'Santa Fe', activo: true },
    { id: 'suc-cen', nombre: 'Central', activo: true },
  ],
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('../../../../context/SucursalContext', () => ({
  useSucursales: () => ({ sucursales: mocks.sucursalesContexto }),
}));
vi.mock('../../../../context/ToastContext', () => ({
  useToast: () => ({ showError: mocks.showError, showSuccess: mocks.showSuccess }),
}));
vi.mock('../../../../lib/api/cliente.client', () => ({
  clienteClient: {
    crear: mocks.crear,
    obtenerValoresUnicos: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('../../../../lib/api/sucursal.client', () => ({
  sucursalClient: { obtenerParaAdmin: mocks.obtenerParaAdmin },
}));
vi.mock('../../../../lib/api/region.client', () => ({
  regionClient: { obtenerTodas: mocks.obtenerTodasRegiones },
}));
vi.mock('./ProvinciaSelect', () => ({ default: () => null }));

describe('ClienteForm: asignación transitiva y obligatoria de sucursal y región', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.crear.mockResolvedValue({ id: 'cli-nuevo' });
    mocks.obtenerParaAdmin.mockResolvedValue([
      { id: 'suc-mza', nombre: 'Mendoza', activo: true },
      { id: 'suc-ros', nombre: 'Rosario', activo: true },
      { id: 'suc-sfe', nombre: 'Santa Fe', activo: true },
      { id: 'suc-cen', nombre: 'Central', activo: true },
    ]);
    mocks.obtenerTodasRegiones.mockResolvedValue([
      {
        id: 'reg-cuyo',
        tenantId: 't1',
        nombre: 'Cuyo',
        descuento: 5,
        activo: true,
        puedeModificar: true,
        motivoBloqueo: null,
        sucursales: [{ id: 'suc-mza', nombre: 'Mendoza' }],
      },
      {
        id: 'reg-litoral',
        tenantId: 't1',
        nombre: 'Litoral',
        descuento: 3,
        activo: true,
        puedeModificar: true,
        motivoBloqueo: null,
        sucursales: [
          { id: 'suc-ros', nombre: 'Rosario' },
          { id: 'suc-sfe', nombre: 'Santa Fe' },
        ],
      },
      {
        id: 'reg-caba',
        tenantId: 't1',
        nombre: 'CABA',
        descuento: 2,
        activo: true,
        puedeModificar: true,
        motivoBloqueo: null,
        sucursales: [{ id: 'suc-cen', nombre: 'Central' }],
      },
      {
        id: 'reg-sur',
        tenantId: 't1',
        nombre: 'Zona Sur',
        descuento: 4,
        activo: true,
        puedeModificar: true,
        motivoBloqueo: null,
        sucursales: [{ id: 'suc-cen', nombre: 'Central' }],
      },
    ]);
  });

  function seleccionarEnCombobox(labelPattern: RegExp, opcion: string) {
    const input = screen.getByRole('combobox', { name: labelPattern });
    fireEvent.focus(input);
    const listbox = input.closest('div')?.parentElement?.querySelector('[role="listbox"]') as HTMLElement;
    const item = within(listbox).getByRole('option', { name: opcion });
    fireEvent.mouseDown(item);
  }

  function opcionesDeCombobox(labelPattern: RegExp): string[] {
    const input = screen.getByRole('combobox', { name: labelPattern });
    fireEvent.focus(input);
    const listbox = input.closest('div')?.parentElement?.querySelector('[role="listbox"]') as HTMLElement;
    return within(listbox).getAllByRole('option').map((el) => el.textContent ?? '');
  }

  async function esperarCargaInicial() {
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Región/i })).not.toBeDisabled();
      expect(screen.getByRole('combobox', { name: /Sucursal/i })).not.toBeDisabled();
    });
  }

  it('si selecciono región con una única sucursal, se autocompleta la sucursal', async () => {
    render(<ClienteForm title="Nuevo cliente" />);
    await esperarCargaInicial();

    seleccionarEnCombobox(/Región/i, 'Cuyo');

    expect(screen.getByRole('combobox', { name: /Región/i })).toHaveValue('Cuyo');
    expect(screen.getByRole('combobox', { name: /Sucursal/i })).toHaveValue('Mendoza');
  });

  it('si selecciono sucursal con una única región, se autocompleta la región', async () => {
    render(<ClienteForm title="Nuevo cliente" />);
    await esperarCargaInicial();

    seleccionarEnCombobox(/Sucursal/i, 'Mendoza');

    expect(screen.getByRole('combobox', { name: /Sucursal/i })).toHaveValue('Mendoza');
    expect(screen.getByRole('combobox', { name: /Región/i })).toHaveValue('Cuyo');
  });

  it('si selecciono región con múltiples sucursales, limita el selector a esas sucursales sin autocompletar', async () => {
    render(<ClienteForm title="Nuevo cliente" />);
    await esperarCargaInicial();

    seleccionarEnCombobox(/Región/i, 'Litoral');

    expect(screen.getByRole('combobox', { name: /Sucursal/i })).toHaveValue('');
    expect(opcionesDeCombobox(/Sucursal/i)).toEqual(['Rosario', 'Santa Fe']);
  });

  it('si selecciono sucursal con múltiples regiones, limita el selector a esas regiones sin autocompletar', async () => {
    render(<ClienteForm title="Nuevo cliente" />);
    await esperarCargaInicial();

    seleccionarEnCombobox(/Sucursal/i, 'Central');

    expect(screen.getByRole('combobox', { name: /Región/i })).toHaveValue('');
    expect(opcionesDeCombobox(/Región/i)).toEqual(['CABA', 'Zona Sur']);
  });

  it('exige región y sucursal como obligatorias al crear y envía regiones_por_sucursal', async () => {
    render(<ClienteForm title="Nuevo cliente" />);
    await esperarCargaInicial();

    fireEvent.change(screen.getByLabelText(/Nombre$/i), { target: { value: 'Cliente Cuyo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Seleccioná al menos una sucursal para el cliente.');
    expect(mocks.crear).not.toHaveBeenCalled();

    seleccionarEnCombobox(/Sucursal/i, 'Central');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Seleccioná una sucursal y una región para el cliente.');
    expect(mocks.crear).not.toHaveBeenCalled();

    seleccionarEnCombobox(/Región/i, 'Zona Sur');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => {
      expect(mocks.crear).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Cliente Cuyo',
          sucursal_ids: ['suc-cen'],
          regiones_por_sucursal: [{ sucursal_id: 'suc-cen', region_id: 'reg-sur' }],
        })
      );
    });
  });
});
