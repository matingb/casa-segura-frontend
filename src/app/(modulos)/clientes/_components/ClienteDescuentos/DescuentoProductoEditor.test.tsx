import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DescuentoProductoEditor from './DescuentoProductoEditor';
import type { ListaPreciosClienteEstado } from '../ListaPreciosCliente/useListaPreciosCliente';
import type { ItemConMargenCalculado } from '../../../../../lib/types/ListaPreciosCliente';

const mocks = vi.hoisted(() => ({
  obtenerTodos: vi.fn(),
  asignarProducto: vi.fn(),
  quitarProducto: vi.fn(),
  showSuccess: vi.fn(),
  showError: vi.fn(),
}));

vi.mock('../../../../../lib/api/producto.client', () => ({
  productoClient: {
    obtenerTodos: mocks.obtenerTodos,
  },
}));

vi.mock('../../../../../lib/api/cliente-descuento.client', () => ({
  clienteDescuentoClient: {
    asignarProducto: mocks.asignarProducto,
    quitarProducto: mocks.quitarProducto,
  },
}));

vi.mock('../../../../../context/ToastContext', () => ({
  useToast: () => ({ showSuccess: mocks.showSuccess, showError: mocks.showError }),
}));

function crearItem(overrides: Partial<ItemConMargenCalculado> = {}): ItemConMargenCalculado {
  return {
    id: 'item-1',
    productoId: 'prod-1',
    codigo: 'CAM-1',
    nombre: 'Cámara Domo',
    subtipoNombre: 'Cámaras',
    precioListaArs: '1000.00',
    descuentoTotalPorcentaje: 0,
    precioFinalArs: '1000.00',
    precioFinalUsd: null,
    descuentosDetalle: [],
    descuentosAportes: [],
    precioSinTope: null,
    precioMinimo: null,
    costoReposicion: null,
    margenMinimo: null,
    noAlcanzaMargen: false,
    ...overrides,
  };
}

async function seleccionarProducto() {
  const inputProducto = await screen.findByPlaceholderText('Buscá por código, nombre o marca');
  fireEvent.focus(inputProducto);
  const opcion = await screen.findByText(/CAM-1 · Cámara Domo/);
  fireEvent.mouseDown(opcion);
  await waitFor(() => expect(screen.getByLabelText('Precio final')).not.toBeDisabled());
}

describe('DescuentoProductoEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.obtenerTodos.mockResolvedValue([
      { id: 'prod-1', codigo: 'CAM-1', nombre: 'Cámara Domo', marca: 'Hikvision' },
    ]);
    mocks.asignarProducto.mockResolvedValue({});
  });

  it('calcula el porcentaje desde Precio final sin contar el descuento general de producto que luego se pisa', async () => {
    const item = crearItem({
      precioListaArs: '1000.00',
      precioFinalArs: '800.00',
      descuentoTotalPorcentaje: 20,
      descuentosAportes: [{ nivel: 'producto', porcentaje: 20 }],
      descuentoProductoGeneral: 20,
    });
    const lista = {
      sucursalId: 'suc-1',
      disponible: true,
      datos: { sucursal: { id: 'suc-1', nombre: 'Central' } },
      items: [item],
    } as unknown as ListaPreciosClienteEstado;

    render(<DescuentoProductoEditor clienteId="cli-1" productos={[]} lista={lista} onChanged={vi.fn()} />);
    await waitFor(() => expect(mocks.obtenerTodos).toHaveBeenCalled());

    await seleccionarProducto();

    const inputPrecioFinal = screen.getByLabelText('Precio final');
    const inputPorcentaje = screen.getByLabelText(/^Descuento/);

    fireEvent.change(inputPrecioFinal, { target: { value: '700' } });

    expect(inputPorcentaje).toHaveValue('30');
    const preview = screen.getByText(/el precio final queda en/).closest('p');
    expect(preview?.textContent).toContain('30,00%');
    expect(preview?.textContent).toMatch(/\$\s*700,00/);
  });

  it('conserva los demás descuentos de la cascada al calcular desde Precio final cuando hay descuento general de producto', async () => {
    // Base 1000, región 10% y habitual 5% => sin descuento de producto: 1000 * 0.9 * 0.95 = 855.
    // Con descuento general de producto 20%: 855 * 0.8 = 684.
    // Al fijar precio final 513 (40% sobre 855), debe calcular 40% y mostrar $513 en la vista previa.
    const item = crearItem({
      precioListaArs: '1000.00',
      precioFinalArs: '684.00',
      descuentoTotalPorcentaje: 31.6,
      descuentosAportes: [
        { nivel: 'region-cliente', porcentaje: 10 },
        { nivel: 'producto', porcentaje: 20 },
        { nivel: 'cliente', porcentaje: 5 },
      ],
      descuentoProductoGeneral: 20,
    });
    const lista = {
      sucursalId: 'suc-1',
      disponible: true,
      datos: { sucursal: { id: 'suc-1', nombre: 'Central' } },
      items: [item],
    } as unknown as ListaPreciosClienteEstado;

    render(<DescuentoProductoEditor clienteId="cli-1" productos={[]} lista={lista} onChanged={vi.fn()} />);
    await waitFor(() => expect(mocks.obtenerTodos).toHaveBeenCalled());

    await seleccionarProducto();

    fireEvent.change(screen.getByLabelText('Precio final'), { target: { value: '513' } });

    expect(screen.getByLabelText(/^Descuento/)).toHaveValue('40');
    const preview = screen.getByText(/el precio final queda en/).closest('p');
    expect(preview?.textContent).toContain('40,00%');
    expect(preview?.textContent).toMatch(/\$\s*513,00/);
  });

  it('calcula bien el porcentaje cuando ya existe un descuento por producto del cliente y uno general', async () => {
    const item = crearItem({
      precioListaArs: '1000.00',
      precioFinalArs: '950.00',
      descuentoTotalPorcentaje: 5,
      descuentosAportes: [{ nivel: 'producto-cliente', porcentaje: 5 }],
      descuentoProductoGeneral: 20,
    });
    const lista = {
      sucursalId: 'suc-1',
      disponible: true,
      datos: { sucursal: { id: 'suc-1', nombre: 'Central' } },
      items: [item],
    } as unknown as ListaPreciosClienteEstado;

    render(
      <DescuentoProductoEditor
        clienteId="cli-1"
        productos={[
          {
            id: 'cdp-1',
            clienteId: 'cli-1',
            productoId: 'prod-1',
            productoCodigo: 'CAM-1',
            productoNombre: 'Cámara Domo',
            productoPrecioBase: 1000,
            porcentaje: 5,
            nota: null,
          },
        ]}
        lista={lista}
        onChanged={vi.fn()}
      />
    );
    await waitFor(() => expect(mocks.obtenerTodos).toHaveBeenCalled());

    await seleccionarProducto();

    fireEvent.change(screen.getByLabelText('Precio final'), { target: { value: '900' } });

    expect(screen.getByLabelText(/^Descuento/)).toHaveValue('10');
    const preview = screen.getByText(/el precio final queda en/).closest('p');
    expect(preview?.textContent).toContain('10,00%');
    expect(preview?.textContent).toMatch(/\$\s*900,00/);
  });

  it('permite un precio entre el actual con descuento general y la base sin descuento general, y valida cuando supera esa base', async () => {
    const item = crearItem({
      precioListaArs: '1000.00',
      precioFinalArs: '800.00',
      descuentoTotalPorcentaje: 20,
      descuentosAportes: [{ nivel: 'producto', porcentaje: 20 }],
      descuentoProductoGeneral: 20,
    });
    const lista = {
      sucursalId: 'suc-1',
      disponible: true,
      datos: { sucursal: { id: 'suc-1', nombre: 'Central' } },
      items: [item],
    } as unknown as ListaPreciosClienteEstado;

    render(<DescuentoProductoEditor clienteId="cli-1" productos={[]} lista={lista} onChanged={vi.fn()} />);
    await waitFor(() => expect(mocks.obtenerTodos).toHaveBeenCalled());

    await seleccionarProducto();

    const inputPrecioFinal = screen.getByLabelText('Precio final');
    fireEvent.change(inputPrecioFinal, { target: { value: '900' } });
    expect(screen.getByLabelText(/^Descuento/)).toHaveValue('10');
    expect(inputPrecioFinal).not.toBeInvalid();

    fireEvent.change(inputPrecioFinal, { target: { value: '1000' } });
    expect(inputPrecioFinal).toBeInvalid();
    expect(screen.getAllByRole('alert').some((el) => el.textContent?.includes('reemplaza al general'))).toBe(true);
  });
});
