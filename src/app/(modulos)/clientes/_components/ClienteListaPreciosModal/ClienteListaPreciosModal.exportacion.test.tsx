import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClienteListaPreciosModal from './ClienteListaPreciosModal';
import { ListaPreciosCliente } from '../../../../../lib/types/ListaPreciosCliente';

const mocks = vi.hoisted(() => ({
  comprobar: vi.fn(),
  listaCliente: vi.fn(),
  exportExcel: vi.fn(),
  exportPdf: vi.fn(),
  cargarMiniaturasPdf: vi.fn(),
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

vi.mock('../../../../../context/ToastContext', () => ({
  useToast: () => ({ showError: mocks.showError, showSuccess: mocks.showSuccess }),
}));
vi.mock('../../../../../lib/hooks/useExportacionCotizacion', () => ({
  useExportacionCotizacion: () => ({ comprobar: mocks.comprobar, ocupado: false, dialogo: null }),
}));
vi.mock('../../../../../lib/hooks/useCotizacionSucursal', () => ({
  useCotizacionSucursal: () => ({ revision: 1, cargando: false }),
}));
vi.mock('../../../../../lib/api/descuento-engine.client', () => ({
  descuentoEngineClient: { listaCliente: mocks.listaCliente },
}));
vi.mock('../../../../../lib/utils/miniaturasPdf', () => ({
  cargarMiniaturasPdf: mocks.cargarMiniaturasPdf,
}));
vi.mock('./exportPdfCliente', () => ({ exportarListaPreciosClientePdf: mocks.exportPdf }));
vi.mock('./exportExcelCliente', () => ({ exportarListaPreciosClienteExcel: mocks.exportExcel }));

const snapshot: ListaPreciosCliente = {
  items: [
    {
      id: 'ps1',
      productoId: 'p1',
      codigo: 'CAM-1',
      nombre: 'Cámara Domo',
      marca: 'Hikvision',
      modelo: 'DS-2CE',
      imagenUrl: 'foto.jpg',
      tipoNombre: 'Videovigilancia',
      subtipoNombre: 'Cámaras',
      precioListaArs: 1000,
      descuentoTotalPorcentaje: 10,
      precioFinalArs: 900,
      precioFinalUsd: 0.75,
      iva: 21,
      descuentosDetalle: [],
      precioSinTope: 900,
      precioMinimo: 500,
      costoReposicion: 500,
      margenMinimo: 0,
      noAlcanzaMargen: false,
    },
    {
      id: 'ps2',
      productoId: 'p2',
      codigo: 'SEN-1',
      nombre: 'Sensor PIR',
      marca: 'DSC',
      modelo: 'LC-100',
      imagenUrl: '',
      tipoNombre: 'Alarmas',
      subtipoNombre: 'Sensores',
      precioListaArs: 500,
      descuentoTotalPorcentaje: 0,
      precioFinalArs: 500,
      precioFinalUsd: 0.42,
      iva: 21,
      descuentosDetalle: [],
      precioSinTope: 500,
      precioMinimo: 250,
      costoReposicion: 250,
      margenMinimo: 0,
      noAlcanzaMargen: false,
    },
  ],
  contexto_monetario: { cotizacion_usd_ars: '1200.000000', cotizacion_version: 'v1', actualizada_at: null, origen: 'TENANT', sucursal_id: null },
  sucursal: { id: 's1', nombre: 'Centro' },
  cliente: { id: 'c1', nombre: 'Cliente Prueba', descuento_porcentaje: 10, regionNombre: null, regionDescuento: null },
};

const baseProps = {
  isOpen: true,
  onClose: vi.fn(),
  clienteId: 'c1',
  clienteNombre: 'Cliente Prueba',
  clienteActivo: true,
  sucursales: [{ id: 's1', nombre: 'Centro' }],
};

describe('ClienteListaPreciosModal exportación y categorías', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.listaCliente.mockResolvedValue(snapshot);
    mocks.cargarMiniaturasPdf.mockResolvedValue(new Map());
    mocks.comprobar.mockImplementation(async (options: { conservar: () => Promise<void> }) => options.conservar());
  });

  it('muestra columnas de Categoría y Subcategoría y filtra por categoría antes de exportar', async () => {
    render(<ClienteListaPreciosModal {...baseProps} />);
    await screen.findByText('Cámara Domo');

    expect(screen.getByRole('columnheader', { name: 'Categoría' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Subcategoría' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    const catInput = screen.getAllByPlaceholderText('Todas')[0];
    fireEvent.mouseDown(catInput);
    fireEvent.click(catInput);
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Alarmas' }));

    expect(screen.queryByText('Cámara Domo')).not.toBeInTheDocument();
    expect(screen.getByText('Sensor PIR')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    const modal = within(screen.getByRole('dialog', { name: /Exportar lista de precios/ }));
    for (const label of [
      'Categoría',
      'Subcategoría',
      'Sucursal',
      'Estado',
      'Costo de reposición',
      'Precio de lista ARS',
      'Precio de lista USD',
      'Precio cliente ARS',
      'Precio cliente USD',
      'IVA (%)',
      'Margen mínimo (%)',
      'Stock mínimo',
      'Cantidad disponible',
      'Cantidad reservada',
    ]) {
      expect(modal.getByRole('checkbox', { name: label })).toBeInTheDocument();
    }
    expect(modal.queryByRole('checkbox', { name: 'Imagen' })).toBeNull();
    expect(modal.queryByRole('checkbox', { name: 'Moneda de referencia' })).toBeNull();
    fireEvent.click(modal.getByRole('button', { name: 'Exportar Excel' }));

    await waitFor(() => expect(mocks.exportExcel).toHaveBeenCalledTimes(1));
    expect(mocks.exportExcel.mock.calls[0][0].filas.map((f: { codigo: string }) => f.codigo)).toEqual(['SEN-1']);
  });

  it('ofrece Imagen y miniaturas solo en PDF y recuerda la selección por separado', async () => {
    const miniaturas = new Map([['foto.jpg', 'data:image/jpeg;base64,abc']]);
    mocks.cargarMiniaturasPdf.mockResolvedValue(miniaturas);
    const { unmount } = render(<ClienteListaPreciosModal {...baseProps} />);
    await screen.findByText('Cámara Domo');

    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    const modalPdf = within(screen.getByRole('dialog', { name: /Exportar lista de precios/ }));
    const checkImagen = modalPdf.getByRole('checkbox', { name: 'Imagen' });
    expect(modalPdf.getByRole('checkbox', { name: 'Moneda de referencia' })).toBeInTheDocument();
    expect(checkImagen).not.toBeChecked();
    expect(modalPdf.getByRole('button', { name: 'Restablecer selección' })).toBeInTheDocument();
    fireEvent.click(checkImagen);
    fireEvent.click(modalPdf.getByRole('button', { name: 'Exportar PDF' }));

    await waitFor(() => expect(mocks.exportPdf).toHaveBeenCalledTimes(1));
    expect(mocks.cargarMiniaturasPdf).toHaveBeenCalledTimes(1);
    expect(mocks.exportPdf.mock.calls[0][0].miniaturas).toBe(miniaturas);

    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    const modalExcel = within(screen.getByRole('dialog', { name: /Exportar lista de precios/ }));
    fireEvent.click(modalExcel.getByRole('checkbox', { name: 'Categoría' }));
    fireEvent.click(modalExcel.getByRole('button', { name: 'Exportar Excel' }));
    await waitFor(() => expect(mocks.exportExcel).toHaveBeenCalledTimes(1));

    unmount();
    render(<ClienteListaPreciosModal {...baseProps} />);
    await screen.findByText('Cámara Domo');

    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    const modalPdfReabierto = within(screen.getByRole('dialog', { name: /Exportar lista de precios/ }));
    expect(modalPdfReabierto.getByRole('checkbox', { name: 'Imagen' })).toBeChecked();
    expect(modalPdfReabierto.getByRole('checkbox', { name: 'Categoría' })).not.toBeChecked();
    fireEvent.click(modalPdfReabierto.getByRole('button', { name: 'Cancelar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    const modalExcelReabierto = within(screen.getByRole('dialog', { name: /Exportar lista de precios/ }));
    expect(modalExcelReabierto.getByRole('checkbox', { name: 'Categoría' })).toBeChecked();
  });

  it('descarta el PDF si cambian los filtros mientras se descargan las imágenes', async () => {
    const { promise, resolve } = Promise.withResolvers<Map<string, string>>();
    mocks.cargarMiniaturasPdf.mockReturnValue(promise);
    render(<ClienteListaPreciosModal {...baseProps} />);
    await screen.findByText('Cámara Domo');

    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    const modal = within(screen.getByRole('dialog', { name: /Exportar lista de precios/ }));
    fireEvent.click(modal.getByRole('checkbox', { name: 'Imagen' }));
    fireEvent.click(modal.getByRole('button', { name: 'Exportar PDF' }));

    const rechazo = expect(mocks.comprobar.mock.results[0].value).rejects.toThrow('durante la descarga de imágenes');

    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    const catInput = screen.getAllByPlaceholderText('Todas')[0];
    fireEvent.mouseDown(catInput);
    fireEvent.click(catInput);
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Alarmas' }));
    resolve(new Map());

    await rechazo;
    expect(mocks.exportPdf).not.toHaveBeenCalled();
  });
});
