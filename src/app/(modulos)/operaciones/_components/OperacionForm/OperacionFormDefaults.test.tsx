import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import VentaForm from './VentaForm';
import CompraForm from './CompraForm';
import TrasladoForm from './TrasladoForm';
import MovimientoForm from './MovimientoForm';
import PagoEditor from './PagoEditor';
import { useSucursales } from '../../../../../context/SucursalContext';
import { operacionesClient, mapApiOperacionDetalleToOperacionDetalle } from '../../../../../lib/api/operaciones.client';
import { productoClient } from '../../../../../lib/api/producto.client';
import type { Producto } from '../../../../../lib/types/Producto';
import { stockClient } from '../../../../../lib/api/stock.client';
import { cuentaFinancieraClient } from '../../../../../lib/api/cuenta-financiera.client';
import { proveedorClient } from '../../../../../lib/api/proveedor.client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

vi.mock('../../../../../context/SucursalContext', () => ({
  useSucursales: vi.fn(),
}));

vi.mock('../../../../../context/ToastContext', () => ({
  useToast: () => ({
    showError: vi.fn(),
    showSuccess: vi.fn(),
  }),
}));

vi.mock('../../../../../lib/api/producto.client', () => ({
  productoClient: { obtenerTodos: vi.fn() },
}));

vi.mock('../../../../../lib/api/stock.client', () => ({
  stockClient: {
    obtenerPaginado: vi.fn(),
  },
}));

vi.mock('../../../../../lib/api/cuenta-financiera.client', () => ({
  cuentaFinancieraClient: {
    obtenerTodas: vi.fn(),
  },
}));

vi.mock('../../../../../lib/api/proveedor.client', () => ({
  proveedorClient: {
    obtenerTodos: vi.fn(),
  },
}));

import { Sucursal } from '../../../../../lib/api/sucursal.client';
import { CuentaFinanciera } from '../../../../../lib/types/CuentaFinanciera';

const mockSucursales: Sucursal[] = [
  { id: 'suc-1', nombre: 'Sucursal Centro', esCentral: true, valorDolar: '1000', valorDolarVersion: '0', valorDolarActualizadaAt: null, valorDolarActualizadaPor: null, descuento: null, activo: true },
  { id: 'suc-2', nombre: 'Sucursal Norte', esCentral: false, valorDolar: '1000', valorDolarVersion: '0', valorDolarActualizadaAt: null, valorDolarActualizadaPor: null, descuento: null, activo: true },
];

const mockCuentas: CuentaFinanciera[] = [
  {
    id: 'cta-1',
    nombre: 'Efectivo',
    porcentajeExtra: 0,
    saldoInicial: 0,
    saldoActual: 0,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
  {
    id: 'cta-2',
    nombre: 'Tarjeta',
    porcentajeExtra: 10,
    saldoInicial: 0,
    saldoActual: 0,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
];

describe('Operaciones Forms - Valores por defecto', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useSucursales).mockReturnValue({
      sucursales: mockSucursales,
      sucursalOptions: [
        { value: '', label: 'Todas las sucursales' },
        { value: 'suc-1', label: 'Sucursal Centro' },
        { value: 'suc-2', label: 'Sucursal Norte' },
      ],
      isLoading: false,
      error: null,
      recargarSucursales: vi.fn(),
    });
    vi.mocked(stockClient.obtenerPaginado).mockResolvedValue({
      data: [],
      hasMore: false,
    });
    vi.mocked(cuentaFinancieraClient.obtenerTodas).mockResolvedValue(mockCuentas);
    vi.mocked(proveedorClient.obtenerTodos).mockResolvedValue([]);
    vi.mocked(productoClient.obtenerTodos).mockResolvedValue([]);
  });

  describe('Sucursal por defecto', () => {
    it('selecciona la primera sucursal en VentaForm cuando hay varias', async () => {
      render(<VentaForm />);
      const selectSucursal = screen.getByLabelText('Sucursal') as HTMLSelectElement;
      expect(selectSucursal.value).toBe('suc-1');
    });

    it('usa el catálogo general y carga la compra sin sucursal', async () => {
      render(<CompraForm />);
      expect(await screen.findByPlaceholderText('Buscar producto...')).toBeInTheDocument();
      expect(screen.queryByLabelText('Sucursal')).not.toBeInTheDocument();
    });

    it('selecciona la primera sucursal de origen en TrasladoForm cuando hay varias', async () => {
      render(<TrasladoForm />);
      const selectOrigen = screen.getByLabelText('Sucursal origen') as HTMLSelectElement;
      expect(selectOrigen.value).toBe('suc-1');
    });

    it('selecciona la primera sucursal en MovimientoForm cuando hay varias', async () => {
      render(<MovimientoForm />);
      const selectSucursal = screen.getByLabelText('Sucursal') as HTMLSelectElement;
      expect(selectSucursal.value).toBe('suc-1');
    });

    it('no falla y permanece vacío si no hay sucursales disponibles', async () => {
      vi.mocked(useSucursales).mockReturnValue({
        sucursales: [],
        sucursalOptions: [{ value: '', label: 'Todas las sucursales' }],
        isLoading: false,
        error: null,
        recargarSucursales: vi.fn(),
      });
      render(<VentaForm />);
      const selectSucursal = screen.getByLabelText('Sucursal') as HTMLSelectElement;
      expect(selectSucursal.value).toBe('');
    });
  });

  describe('Producto por defecto', () => {
    it('muestra una fila de producto lista para agregar en VentaForm', async () => {
      render(<VentaForm />);
      expect(await screen.findByPlaceholderText('Buscar producto...')).toBeInTheDocument();
      const inputCantidad = screen.getByLabelText('Cantidad de la fila 1') as HTMLInputElement;
      expect(inputCantidad.value).toBe('1');
      expect(screen.getByRole('region', { name: 'Entrega' })).toHaveTextContent('Agregá un producto');
    });

    it('muestra una fila de producto lista para agregar en CompraForm', async () => {
      render(<CompraForm />);
      expect(await screen.findByPlaceholderText('Buscar producto...')).toBeInTheDocument();
      const inputCantidad = screen.getByLabelText('Cantidad de la fila 1') as HTMLInputElement;
      expect(inputCantidad.value).toBe('1');
      expect(screen.queryByLabelText('Cantidad a impactar del stock de la fila 1')).not.toBeInTheDocument();
    });

    it('muestra una fila de producto lista para agregar en TrasladoForm', async () => {
      render(<TrasladoForm />);
      expect(await screen.findByPlaceholderText('Buscar producto...')).toBeInTheDocument();
    });
  });

  describe('Panel Stock de una compra', () => {
    it('selecciona ubicaciones y divide las unidades del mismo producto en el alta', async () => {
      const crear = vi.spyOn(operacionesClient, 'crear')
        .mockResolvedValue(mapApiOperacionDetalleToOperacionDetalle({ id: 'op-1' }));
      vi.mocked(proveedorClient.obtenerTodos).mockResolvedValue([
        { id: 'prov-1', nombre: 'Proveedor Uno', cuit: '', email: '', telefono: '' },
      ]);
      vi.mocked(productoClient.obtenerTodos).mockResolvedValue([
        { id: 'prod-1', codigo: 'CAM-1', nombre: 'Cámara', costoReposicionBase: 100 } as Producto,
      ]);

      try {
        render(<CompraForm />);
        const producto = await screen.findByPlaceholderText('Buscar producto...');
        fireEvent.focus(producto);
        fireEvent.mouseDown(screen.getByRole('option', { name: '[CAM-1] Cámara' }));
        fireEvent.change(screen.getByLabelText('Cantidad de la fila 1'), { target: { value: '5' } });
        fireEvent.change(screen.getByLabelText('Proveedor'), { target: { value: 'prov-1' } });
        fireEvent.change(screen.getByLabelText('Número de remito'), { target: { value: 'R-1' } });
        fireEvent.click(screen.getByRole('button', { name: /no pagar ahora/i }));

        const panel = within(screen.getByRole('region', { name: 'Stock' }));
        expect(panel.getByRole('button', { name: /no recibir ahora/i })).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(panel.getByRole('button', { name: /por producto/i }));
        fireEvent.change(panel.getByLabelText('Sucursal para Cámara, destino 1'), { target: { value: 'suc-1' } });
        fireEvent.click(panel.getByRole('button', { name: 'Agregar destino para Cámara' }));
        const segundoDestino = panel.getByLabelText('Sucursal para Cámara, destino 2');
        expect(segundoDestino).toHaveFocus();
        fireEvent.change(panel.getByLabelText('Unidades para Cámara, destino 1'), { target: { value: '2' } });
        fireEvent.change(segundoDestino, { target: { value: 'suc-2' } });
        expect(panel.getByLabelText('Unidades para Cámara, destino 2')).toHaveValue(3);

        fireEvent.submit(producto.closest('form')!);
        await waitFor(() => expect(crear).toHaveBeenCalledWith(expect.objectContaining({
          tipo: 'compra',
          registrarFinanzasAhora: false,
          recepciones: [
            { sucursalId: 'suc-1', items: [{ indiceItem: 0, cantidad: 2 }] },
            { sucursalId: 'suc-2', items: [{ indiceItem: 0, cantidad: 3 }] },
          ],
        })));
      } finally {
        crear.mockRestore();
      }
    });
  });

  it('conserva el descuento y las cantidades de entrega al alternar modos y presupuesto de venta', async () => {
    vi.mocked(stockClient.obtenerPaginado).mockResolvedValue({
      data: [{
        id: 'stock-1', productoId: 'prod-1', sucursalId: 'suc-1',
        nombre: 'Cámara', precioVentaArs: 100, cantidadDisponible: 3,
      } as Awaited<ReturnType<typeof stockClient.obtenerPaginado>>['data'][number]],
      hasMore: false,
    });
    render(<VentaForm />);

    const descuento = screen.getByLabelText(/descuento \(\$\)/i);
    fireEvent.change(descuento, { target: { value: '10' } });
    const producto = await screen.findByPlaceholderText('Buscar producto...');
    fireEvent.focus(producto);
    fireEvent.mouseDown(await screen.findByRole('option', { name: /cámara/i }));
    fireEvent.change(screen.getByLabelText('Cantidad de la fila 1'), { target: { value: '5' } });

    const entrega = () => within(screen.getByRole('region', { name: 'Entrega' }));
    expect(entrega().getByRole('button', { name: /entrega completa/i })).toHaveAttribute('aria-pressed', 'true');
    expect(entrega().getByText('5 unidades desde Sucursal Centro')).toBeInTheDocument();
    fireEvent.click(entrega().getByRole('button', { name: /por producto/i }));
    const unidades = () => entrega().getByRole('spinbutton', { name: /unidades a entregar.*cámara/i });
    expect(unidades()).toHaveValue(5);
    fireEvent.change(unidades(), { target: { value: '2' } });
    expect(entrega().getByText(/3 pendientes/)).toBeInTheDocument();
    fireEvent.click(entrega().getByRole('button', { name: /no entregar ahora/i }));
    expect(entrega().queryByRole('spinbutton')).not.toBeInTheDocument();
    fireEvent.click(entrega().getByRole('button', { name: /por producto/i }));

    const presupuesto = screen.getByRole('switch', { name: 'Guardar como presupuesto' });
    fireEvent.click(presupuesto);
    expect(screen.queryByRole('region', { name: 'Entrega' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Guardar presupuesto' }).length).toBeGreaterThan(0);
    fireEvent.click(presupuesto);
    expect(unidades()).toHaveValue(2);
    expect(descuento).toHaveValue(10);
  });

  it('conserva las líneas al cambiar a presupuesto y guarda sin los impactos elegidos en el borrador', async () => {
    const crear = vi.spyOn(operacionesClient, 'crear')
      .mockResolvedValue(mapApiOperacionDetalleToOperacionDetalle({ id: 'pre-1', es_presupuesto: true }));
    vi.mocked(proveedorClient.obtenerTodos).mockResolvedValue([
      { id: 'prov-1', nombre: 'Proveedor Uno', cuit: '', email: '', telefono: '' },
    ]);
    vi.mocked(productoClient.obtenerTodos).mockResolvedValue([
      { id: 'prod-1', codigo: 'CAM-1', nombre: 'Cámara', costoReposicionBase: 100 } as Producto,
    ]);

    try {
      render(<CompraForm />);
      const producto = await screen.findByPlaceholderText('Buscar producto...');
      fireEvent.focus(producto);
      fireEvent.mouseDown(screen.getByRole('option', { name: '[CAM-1] Cámara' }));
      fireEvent.change(screen.getByLabelText('Cantidad de la fila 1'), { target: { value: '5' } });
      fireEvent.change(screen.getByLabelText('Proveedor'), { target: { value: 'prov-1' } });
      fireEvent.change(screen.getByLabelText('Guardar como'), { target: { value: 'presupuesto' } });
      expect(screen.getByLabelText('Cantidad de la fila 1')).toHaveValue(5);
      expect(screen.queryByRole('region', { name: 'Stock' })).not.toBeInTheDocument();

      fireEvent.submit(producto.closest('form')!);
      await waitFor(() => expect(crear).toHaveBeenCalledWith(expect.objectContaining({
        tipo: 'compra', esPresupuesto: true, registrarFinanzasAhora: false, cuentas: [],
        items: [expect.objectContaining({ productoId: 'prod-1', cantidad: 5 })],
      })));
    } finally {
      crear.mockRestore();
    }
  });

  it('excluye las cuentas desactivadas de un nuevo pago', async () => {
    vi.mocked(cuentaFinancieraClient.obtenerTodas).mockResolvedValue([
      mockCuentas[0], { ...mockCuentas[1], activa: false },
    ]);
    render(<PagoEditor
      mercaderia={100} modo="unica" filas={[]} onModoChange={vi.fn()} onFilasChange={vi.fn()}
    />);
    expect(await screen.findByRole('button', { name: /efectivo/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /tarjeta/i })).not.toBeInTheDocument();
  });

  describe('Pago e impacto por defecto', () => {
    it('no muestra los switches globales de pago ni stock en una compra', () => {
      render(<CompraForm />);

      expect(screen.getByRole('heading', { name: 'Pago' })).toBeInTheDocument();
      expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    });

    it('ofrece dejar pendiente el pago desde el bloque Pago', () => {
      const onModoChange = vi.fn();
      const onFilasChange = vi.fn();
      render(
        <PagoEditor
          mercaderia={1000}
          modo="unica"
          onModoChange={onModoChange}
          filas={[{ cuentaFinancieraId: 'cta-1' }]}
          onFilasChange={onFilasChange}
          habilitado={true}
          etiquetaPendiente="No pagar ahora"
          detallePendiente="La compra queda pendiente de pago."
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /no pagar ahora/i }));

      expect(onModoChange).toHaveBeenCalledWith('pendiente');
      expect(onFilasChange).toHaveBeenCalledWith([]);
    });

    it('activa "Una sola cuenta" por defecto pero sin cuenta seleccionada', async () => {
      render(
        <PagoEditor
          mercaderia={1000}
          modo="unica"
          onModoChange={vi.fn()}
          filas={[]}
          onFilasChange={vi.fn()}
          habilitado={true}
        />
      );

      const btnUnaSolaCuenta = screen.getByRole('button', { name: /una sola cuenta/i });
      expect(btnUnaSolaCuenta).toHaveAttribute('aria-pressed', 'true');

      const btnDividido = screen.getByRole('button', { name: /dividido/i });
      expect(btnDividido).toHaveAttribute('aria-pressed', 'false');

      // Las opciones de cuentas están visibles pero ninguna está seleccionada
      const btnEfectivo = await screen.findByRole('button', { name: /efectivo/i });
      expect(btnEfectivo).toHaveAttribute('aria-pressed', 'false');

      const btnTarjeta = screen.getByRole('button', { name: /tarjeta/i });
      expect(btnTarjeta).toHaveAttribute('aria-pressed', 'false');
    });

    it('muestra el precio total y debajo el valor de base + recargo en las tarjetas de cuentas', async () => {
      render(
        <PagoEditor
          mercaderia={1000}
          modo="unica"
          onModoChange={vi.fn()}
          filas={[{ cuentaFinancieraId: 'cta-2' }]}
          onFilasChange={vi.fn()}
          habilitado={true}
        />
      );

      // Tarjeta cuenta con recargo (cta-2: Tarjeta con 10%)
      const btnTarjeta = await screen.findByRole('button', { name: /tarjeta/i });
      expect(btnTarjeta).toHaveAttribute('aria-pressed', 'true');
      expect(btnTarjeta.textContent).toContain('Recargo 10,00%');
      expect(btnTarjeta.textContent).toContain('+');

      // Tarjeta cuenta sin recargo (cta-1: Efectivo con 0%)
      const btnEfectivo = screen.getByRole('button', { name: /efectivo/i });
      expect(btnEfectivo).toHaveAttribute('aria-pressed', 'false');
      expect(btnEfectivo.textContent).toContain('Sin recargo');
    });

    it('no renderiza botones de modo en PagoEditor cuando modo es "derivado"', () => {
      render(
        <PagoEditor
          mercaderia={0}
          modo="derivado"
          onModoChange={vi.fn()}
          filas={[{ cuentaFinancieraId: '' }]}
          onFilasChange={vi.fn()}
          habilitado={true}
        />
      );

      expect(screen.queryByRole('button', { name: /una sola cuenta/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /dividido/i })).not.toBeInTheDocument();
    });
  });
});
