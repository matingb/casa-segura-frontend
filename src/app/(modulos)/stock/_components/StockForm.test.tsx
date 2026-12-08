import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StockForm from './StockForm';
import { stockClient } from '../../../../lib/api/stock.client';
import { StockItem } from '../../../../lib/types/Stock';
import { productoClient } from '../../../../lib/api/producto.client';
const { cotizacion, toast, push } = vi.hoisted(() => ({ cotizacion: { cotizacion_usd_ars: '1000.000000', cotizacion_version: '3', actualizada_at: null }, toast: { showError: vi.fn(), showSuccess: vi.fn() }, push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('../../../../context/ToastContext', () => ({ useToast: () => toast }));
vi.mock('../../../../context/CotizacionContext', () => ({ useCotizacion: () => ({ datos: cotizacion, recargar: vi.fn(), error: null }) }));
vi.mock('../../../../lib/hooks/useCotizacionSucursal', () => ({ useCotizacionSucursal: () => ({ datos: cotizacion, recargar: vi.fn(async () => cotizacion), error: null, cargando: false }) }));
vi.mock('../../../../context/SucursalContext', () => ({ useSucursales: () => ({ sucursales: [{ id: 's1', nombre: 'Centro' }] }) }));
vi.mock('../../../../lib/hooks/useClasificacion', () => ({ useClasificacion: () => ({ getSubtipoNombre: () => 'Subtipo' }) }));
vi.mock('../_hooks/useStockDetalle', () => ({ useStockDetalle: () => ({ stockItem: null, isLoading: false, error: null, reload: vi.fn() }) }));
vi.mock('../../../../lib/api/stock.client', () => ({ stockClient: { actualizar: vi.fn(), crear: vi.fn() } }));
vi.mock('../../../../lib/api/producto.client', () => ({ productoClient: { obtenerTodos: vi.fn() } }));
const item = { id: 'stock-1', productoId: 'p1', sucursalId: 's1', sucursalNombre: 'Centro', nombre: 'Producto', codigo: 'P1', costoReposicion: 1, margenMinimo: 10, iva: 21, activo: true, stockMinimo: 2, cantidadDisponible: 42, cantidadReservada: 3, precioVentaArs: 123.4, precioVentaUsd: 0.1234, contextoMonetario: cotizacion, precio: { moneda_referencia: 'USD', importe_referencia: '0.1234', ars: '123.40', usd: '0.1234', estado: 'VINCULADO' } } as StockItem;
describe('Guardado del precio de sucursal', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.mocked(stockClient.actualizar).mockResolvedValue(item); });
  it('manda un único principal preciso y omite cantidades sin editar', async () => {
    render(<StockForm title="Editar" stockItem={item} />);
    fireEvent.change(screen.getByLabelText('Precio de sucursal'), { target: { value: '0.1235' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.actualizar).toHaveBeenCalled());
    const payload = vi.mocked(stockClient.actualizar).mock.calls[0][1];
    expect(payload.precio).toEqual({ moneda_referencia: 'USD', importe_referencia: '0.1235', cotizacion_version: '3' });
    expect(payload).not.toHaveProperty('cantidad_disponible');
    expect(payload).not.toHaveProperty('cantidad_reservada');
    expect(payload).not.toHaveProperty('precio_venta_ars');
  });
  it('manda el costo con su moneda solo cuando cambia', async () => {
    render(<StockForm title="Editar" stockItem={item} />);
    fireEvent.change(screen.getAllByLabelText('Moneda')[1], { target: { value: 'USD' } });
    fireEvent.change(screen.getByLabelText('Costo de reposición'), { target: { value: '0.05' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.actualizar).toHaveBeenCalled());
    const payload = vi.mocked(stockClient.actualizar).mock.calls[0][1];
    expect(payload.costo).toEqual({ moneda_referencia: 'USD', importe_referencia: '0.05', cotizacion_version: '3' });
    expect(payload).not.toHaveProperty('costo_reposicion');
    expect(payload).not.toHaveProperty('precio');
  });
  it('incluye solamente la cantidad que el usuario corrigió', async () => {
    render(<StockForm title="Editar" stockItem={item} />);
    fireEvent.change(screen.getByLabelText('Cantidad disponible'), { target: { value: '43' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.actualizar).toHaveBeenCalled());
    const payload = vi.mocked(stockClient.actualizar).mock.calls[0][1];
    expect(payload.cantidad_disponible).toBe(43);
    expect(payload).not.toHaveProperty('cantidad_reservada');
    expect(payload).not.toHaveProperty('precio');
    expect(payload).not.toHaveProperty('costo');
  });
  it('sin precio propio, el precio arranca vacío y no se guarda el del producto', async () => {
    const heredado = { ...item, precioDesdeProducto: true, precioGlobal: { moneda_referencia: 'ARS', importe_referencia: '500.00', ars: '500.00', usd: '0.5000', estado: 'VINCULADO' } } as StockItem;
    render(<StockForm title="Editar" stockItem={heredado} />);
    const input = screen.getByLabelText('Precio de sucursal');
    expect(input).toHaveValue(null);
    expect(input.getAttribute('placeholder')).toMatch(/500/);
    expect(screen.getByText(/^Si lo dejás vacío, se usa el precio base del producto: .*500/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.actualizar).toHaveBeenCalled());
    expect(vi.mocked(stockClient.actualizar).mock.calls[0][1]).not.toHaveProperty('precio');
  });
  it('borrar el precio propio lo manda vacío para volver al del producto', async () => {
    render(<StockForm title="Editar" stockItem={item} />);
    fireEvent.change(screen.getByLabelText('Precio de sucursal'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.actualizar).toHaveBeenCalled());
    expect(vi.mocked(stockClient.actualizar).mock.calls[0][1].precio).toBeNull();
  });
  it('muestra el costo base como referencia sin guardarlo como costo propio al crear stock', async () => {
    vi.mocked(productoClient.obtenerTodos).mockResolvedValue([{
      id: 'p1', codigo: 'P1', nombre: 'Producto', costoReposicionBase: 50,
    }] as Awaited<ReturnType<typeof productoClient.obtenerTodos>>);
    vi.mocked(stockClient.crear).mockResolvedValue(item);
    render(<StockForm title="Nuevo stock" />);
    const selector = await screen.findByPlaceholderText('Buscar producto...');
    fireEvent.focus(selector);
    fireEvent.mouseDown(screen.getByRole('option', { name: /P1.*Producto/ }));
    fireEvent.change(screen.getByLabelText('Sucursal'), { target: { value: 's1' } });

    const costo = screen.getByLabelText('Costo de reposición');
    expect(costo).toHaveValue(null);
    expect(costo).toHaveAttribute('placeholder', expect.stringContaining('50'));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.crear).toHaveBeenCalled());
    expect(vi.mocked(stockClient.crear).mock.calls[0][0]).not.toHaveProperty('costo');
  });
  it('mantiene vacío el costo heredado al editar y envía null al borrar un costo propio', async () => {
    const costoGlobal = { moneda_referencia: 'ARS', importe_referencia: '50.00', ars: '50.00', usd: '0.0500', estado: 'VINCULADO' } as const;
    const { rerender } = render(<StockForm title="Editar" stockItem={{
      ...item, costo: costoGlobal, costoGlobal, costoDesdeProducto: true,
    }} />);
    expect(screen.getByLabelText('Costo de reposición')).toHaveValue(null);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.actualizar).toHaveBeenCalledTimes(1));
    expect(vi.mocked(stockClient.actualizar).mock.calls[0][1]).not.toHaveProperty('costo');

    rerender(<StockForm title="Editar" stockItem={{ ...item, costoGlobal, costoDesdeProducto: false }} />);
    fireEvent.change(screen.getByLabelText('Costo de reposición'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.actualizar).toHaveBeenCalledTimes(2));
    expect(vi.mocked(stockClient.actualizar).mock.calls[1][1].costo).toBeNull();
  });
  it('permite corregir la cantidad disponible al editar desde el detalle y mantiene reservada en solo lectura', async () => {
    render(<StockForm title="Detalle" stockItem={item} readOnly />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText('Cantidad reservada')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Cantidad disponible'), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(stockClient.actualizar).toHaveBeenCalled());
    const payload = vi.mocked(stockClient.actualizar).mock.calls[0][1];
    expect(payload.cantidad_disponible).toBe(45);
    expect(payload).not.toHaveProperty('cantidad_reservada');
  });
});
