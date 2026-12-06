import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClientesCatalogo from './ClientesCatalogo';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  obtenerPaginadoConTotal: vi.fn(),
  obtenerValoresUnicos: vi.fn(),
  obtenerTodasRegiones: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('../../../../../lib/api/cliente.client', () => ({
  clienteClient: {
    obtenerPaginadoConTotal: mocks.obtenerPaginadoConTotal,
    obtenerValoresUnicos: mocks.obtenerValoresUnicos,
  },
}));
vi.mock('../../../../../lib/api/region.client', () => ({
  regionClient: {
    obtenerTodas: mocks.obtenerTodasRegiones,
  },
}));

describe('ClientesCatalogo: filtro dependiente de región y sucursal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.obtenerPaginadoConTotal.mockResolvedValue({
      data: [
        {
          id: 'cli-1',
          nombre: 'Cliente Mendoza',
          tipoCliente: 'persona',
          razonSocial: '',
          nombreContacto: '',
          sucursales: [{ id: 'suc-mza', nombre: 'Mendoza' }],
          tipoDocumento: '',
          nroDocumento: '',
          condicionIva: '',
          email: '',
          telefono: '',
          direccion: '',
          localidad: '',
          provincia: 'Mendoza',
          codigoPostal: '',
          descuentoPorcentaje: null,
          observaciones: '',
          activo: true,
        },
      ],
      page: 1,
      totalPages: 1,
      total: 1,
    });
    mocks.obtenerValoresUnicos.mockImplementation(async (campo: string) => {
      if (campo === 'region') return ['Cuyo', 'Litoral'];
      if (campo === 'sucursal') return ['Central', 'Mendoza', 'Rosario', 'Santa Fe'];
      if (campo === 'provincia') return ['Buenos Aires', 'Mendoza', 'Santa Fe'];
      if (campo === 'estado') return ['Activo', 'Inactivo'];
      return [];
    });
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
    ]);
  });

  async function abrirFiltros() {
    fireEvent.click(screen.getByRole('button', { name: /Filtros/i }));
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Región' })).not.toBeDisabled();
    });
  }

  function seleccionarEnCombobox(label: string, opcion: string) {
    const input = screen.getByRole('combobox', { name: label });
    fireEvent.focus(input);
    const listbox = input.closest('div')?.parentElement?.querySelector('[role="listbox"]') as HTMLElement;
    const item = within(listbox).getByRole('option', { name: opcion });
    fireEvent.mouseDown(item);
  }

  function opcionesDeCombobox(label: string): string[] {
    const input = screen.getByRole('combobox', { name: label });
    fireEvent.focus(input);
    const listbox = input.closest('div')?.parentElement?.querySelector('[role="listbox"]') as HTMLElement;
    return within(listbox).getAllByRole('option').map((el) => el.textContent ?? '');
  }

  it('si la región tiene una única sucursal, la selecciona por defecto y restringe las opciones a esa sucursal', async () => {
    render(<ClientesCatalogo />);
    await abrirFiltros();

    seleccionarEnCombobox('Región', 'Cuyo');

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Sucursal' })).toHaveValue('Mendoza');
    });
    expect(opcionesDeCombobox('Sucursal')).toEqual(['Mendoza']);
    await waitFor(() => {
      expect(mocks.obtenerPaginadoConTotal).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filtros: expect.objectContaining({ region: 'Cuyo', sucursal: 'Mendoza' }),
        })
      );
    });
  });

  it('si la región tiene más de una sucursal, no preselecciona ninguna y restringe el filtro a esas sucursales', async () => {
    render(<ClientesCatalogo />);
    await abrirFiltros();

    seleccionarEnCombobox('Región', 'Litoral');

    await waitFor(() => {
      expect(mocks.obtenerPaginadoConTotal).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filtros: expect.objectContaining({ region: 'Litoral', sucursal: '' }),
        })
      );
    });
    expect(screen.getByRole('combobox', { name: 'Sucursal' })).toHaveValue('Todos');
    expect(opcionesDeCombobox('Sucursal')).toEqual(['Todos', 'Rosario', 'Santa Fe']);

    seleccionarEnCombobox('Sucursal', 'Rosario');
    await waitFor(() => {
      expect(mocks.obtenerPaginadoConTotal).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filtros: expect.objectContaining({ region: 'Litoral', sucursal: 'Rosario' }),
        })
      );
    });
  });

  it('al quitar el filtro de región limpia la sucursal y restaura todas las sucursales disponibles', async () => {
    render(<ClientesCatalogo />);
    await abrirFiltros();

    seleccionarEnCombobox('Región', 'Cuyo');
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Sucursal' })).toHaveValue('Mendoza');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtro Región' }));

    await waitFor(() => {
      expect(mocks.obtenerPaginadoConTotal).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filtros: expect.objectContaining({ region: '', sucursal: '' }),
        })
      );
    });
    expect(opcionesDeCombobox('Sucursal')).toEqual(['Todos', 'Central', 'Mendoza', 'Rosario', 'Santa Fe']);
  });
});
