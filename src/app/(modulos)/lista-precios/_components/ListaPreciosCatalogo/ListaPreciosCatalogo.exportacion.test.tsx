import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ListaPreciosCatalogo from './ListaPreciosCatalogo';
import { ContextoMonetario } from '../../../../../lib/types/Moneda';
import { StockItem } from '../../../../../lib/types/Stock';
import { ItemConMargenCalculado } from '../../../../../lib/types/ListaPreciosCliente';

const mocks = vi.hoisted(() => ({
  listaState: null as unknown,
  comprobar: vi.fn(),
  revalidarAcceso: vi.fn(),
  exportExcel: vi.fn(),
  exportPdf: vi.fn(),
  cargarMiniaturasPdf: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../_hooks/useListaPrecios', () => ({ useListaPrecios: () => mocks.listaState }));
vi.mock('../../../../../lib/hooks/useExportacionCotizacion', () => ({
  useExportacionCotizacion: () => ({ comprobar: mocks.comprobar, ocupado: false, dialogo: null }),
}));
vi.mock('../../_lib/exportExcel', () => ({ exportarListaPreciosExcel: mocks.exportExcel }));
vi.mock('../../_lib/exportPdf', () => ({ exportarListaPreciosPdf: mocks.exportPdf }));
vi.mock('../../_lib/miniaturasPdf', () => ({ cargarMiniaturasPdf: mocks.cargarMiniaturasPdf }));

const contexto = {
  cotizacion_usd_ars: null,
  cotizacion_version: 'v1',
  actualizada_at: null,
  origen: 'TENANT',
  sucursal_id: null,
} as ContextoMonetario;

const item = {
  id: 'ps1', productoId: 'p1', sucursalId: 's1', sucursalNombre: 'Centro', codigo: 'COD-1',
  nombre: 'Producto de prueba', marca: 'Marca', modelo: 'Modelo', imagenUrl: '', subtipoId: 'subtipo',
  precioBase: 100, activo: true, costoReposicion: 50, precioVentaArs: 100, precioVentaUsd: null,
  contextoMonetario: contexto, iva: 21, margenMinimo: 0, descuento: null, stockMinimo: 0,
  cantidadDisponible: 1, cantidadReservada: 0,
} as StockItem;

const precio = {
  id: 'ps1', productoId: 'p1', codigo: 'COD-1', nombre: 'Producto de prueba', subtipoNombre: 'subtipo',
  precioListaArs: 100, descuentoTotalPorcentaje: 10, precioFinalArs: 90, precioFinalUsd: null,
  precioSinTope: 90, precioMinimo: 50, costoReposicion: 50, margenMinimo: 0,
  noAlcanzaMargen: false, descuentosDetalle: [],
} as ItemConMargenCalculado;

function listaCompleta() {
  const precios = new Map([['ps1', precio]]);
  return {
    getCategoriaNombre: () => 'Categoría de prueba',
    getSubtipoNombre: (id: string) => id,
    sucursalId: 's1',
    sucursalOptions: [{ value: 's1', label: 'Centro' }],
    regionId: '',
    regionOptions: [],
    onRegionChange: vi.fn(),
    regionNombre: null,
    contexto,
    error: null,
    actualizarSeleccion: vi.fn(),
    revalidarAcceso: mocks.revalidarAcceso,
    precios,
    puedeExportar: true,
    reintentar: vi.fn(),
    items: [item],
    pageItems: [item],
    page: 1,
    totalPages: 1,
    setPage: vi.fn(),
    isLoading: false,
    sucursalNombre: 'Centro',
    sort: [],
    onSortChange: vi.fn(),
    search: '',
    onSearchChange: vi.fn(),
    filters: { sucursal: 's1', marca: '', modelo: '', subtipo: '' },
    onFilterChange: vi.fn(),
    filterOptions: { sucursal: [{ value: 's1', label: 'Centro' }] },
  };
}

describe('ListaPreciosCatalogo exportación', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.listaState = listaCompleta();
    mocks.revalidarAcceso.mockResolvedValue(undefined);
    mocks.cargarMiniaturasPdf.mockResolvedValue(new Map());
    mocks.comprobar.mockImplementation(async (options: { conservar: () => Promise<void> }) => options.conservar());
  });

  it('revalida y exporta el snapshot completo vigente', async () => {
    render(<ListaPreciosCatalogo />);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    const modal = within(screen.getByRole('dialog'));
    expect(modal.getByRole('checkbox', { name: 'Imagen' })).not.toBeChecked();
    fireEvent.click(modal.getByRole('button', { name: 'Exportar' }));

    await waitFor(() => expect(mocks.exportPdf).toHaveBeenCalledTimes(1));
    expect(mocks.revalidarAcceso).toHaveBeenCalledTimes(1);
    expect(mocks.cargarMiniaturasPdf).not.toHaveBeenCalled();
    expect(mocks.exportExcel).not.toHaveBeenCalled();
  });

  it('pasa las miniaturas al PDF solo cuando se elige Imagen', async () => {
    const lista = listaCompleta();
    const miniaturas = new Map([['foto.jpg', 'miniatura']]);
    mocks.listaState = lista;
    mocks.cargarMiniaturasPdf.mockResolvedValue(miniaturas);
    render(<ListaPreciosCatalogo />);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    const modal = within(screen.getByRole('dialog'));
    fireEvent.click(modal.getByRole('checkbox', { name: 'Imagen' }));
    fireEvent.click(modal.getByRole('button', { name: 'Exportar' }));

    await waitFor(() => expect(mocks.exportPdf).toHaveBeenCalledWith(
      lista.items, expect.arrayContaining(['imagen']), lista.sucursalNombre, lista.getSubtipoNombre,
      lista.contexto, lista.precios, lista.regionNombre, miniaturas, lista.getCategoriaNombre,
    ));
    expect(mocks.cargarMiniaturasPdf).toHaveBeenCalledWith(lista.items);
  });

  it('Excel no ofrece la columna Imagen', () => {
    render(<ListaPreciosCatalogo />);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    expect(within(screen.getByRole('dialog')).queryByRole('checkbox', { name: 'Imagen' })).toBeNull();
  });

  it('descarta el PDF si cambian los filtros mientras se descargan las fotos', async () => {
    const { promise, resolve } = Promise.withResolvers<Map<string, string>>();
    mocks.cargarMiniaturasPdf.mockReturnValue(promise);
    const { rerender } = render(<ListaPreciosCatalogo />);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    const modal = within(screen.getByRole('dialog'));
    fireEvent.click(modal.getByRole('checkbox', { name: 'Imagen' }));
    fireEvent.click(modal.getByRole('button', { name: 'Exportar' }));
    const rechazo = expect(mocks.comprobar.mock.results[0].value).rejects.toThrow('durante la descarga de imágenes');

    mocks.listaState = { ...listaCompleta(), search: 'Otro producto' };
    rerender(<ListaPreciosCatalogo />);
    resolve(new Map());

    await rechazo;
    expect(mocks.exportPdf).not.toHaveBeenCalled();
  });

  it.each(['PDF', 'Excel'])('bloquea una confirmación de %s si el snapshot quedó incompleto', async (formato) => {
    const { rerender } = render(<ListaPreciosCatalogo />);
    fireEvent.click(screen.getByRole('button', { name: `Exportar ${formato}` }));

    mocks.listaState = {
      ...listaCompleta(),
      contexto: null,
      precios: new Map(),
      items: [],
      pageItems: [],
      puedeExportar: false,
      isLoading: true,
    };
    rerender(<ListaPreciosCatalogo />);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Exportar' }));

    expect(mocks.comprobar).not.toHaveBeenCalled();
    expect(mocks.exportPdf).not.toHaveBeenCalled();
    expect(mocks.exportExcel).not.toHaveBeenCalled();
    expect(mocks.revalidarAcceso).not.toHaveBeenCalled();
  });

  it('mantiene deshabilitadas las descargas mientras la lista no está preparada', () => {
    mocks.listaState = {
      ...listaCompleta(),
      contexto: null,
      precios: new Map(),
      items: [],
      pageItems: [],
      puedeExportar: false,
      isLoading: true,
    };
    render(<ListaPreciosCatalogo />);

    expect(screen.getByRole('button', { name: 'Exportar Excel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Exportar PDF' })).toBeDisabled();
  });

  it('guarda y recupera por separado las columnas elegidas para PDF y Excel', async () => {
    const { unmount } = render(<ListaPreciosCatalogo />);

    // Configurar y exportar PDF con Imagen
    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    const modalPdf = within(screen.getByRole('dialog'));
    fireEvent.click(modalPdf.getByRole('checkbox', { name: 'Imagen' }));
    fireEvent.click(modalPdf.getByRole('button', { name: 'Exportar' }));
    await waitFor(() => expect(mocks.exportPdf).toHaveBeenCalledTimes(1));

    // Configurar y exportar Excel con Costo de reposición
    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    const modalExcel = within(screen.getByRole('dialog'));
    const checkboxCosto = modalExcel.getByRole('checkbox', { name: 'Costo de reposición' });
    expect(checkboxCosto).not.toBeChecked();
    fireEvent.click(checkboxCosto);
    fireEvent.click(modalExcel.getByRole('button', { name: 'Exportar' }));
    await waitFor(() => expect(mocks.exportExcel).toHaveBeenCalledTimes(1));

    unmount();
    render(<ListaPreciosCatalogo />);

    // Al volver a abrir PDF recuerda Imagen, pero no Costo de reposición
    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    const modalPdfReabierto = within(screen.getByRole('dialog'));
    expect(modalPdfReabierto.getByRole('checkbox', { name: 'Imagen' })).toBeChecked();
    expect(modalPdfReabierto.getByRole('checkbox', { name: 'Costo de reposición' })).not.toBeChecked();
    fireEvent.click(modalPdfReabierto.getByRole('button', { name: 'Cancelar' }));

    // Al volver a abrir Excel recuerda Costo de reposición
    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    const modalExcelReabierto = within(screen.getByRole('dialog'));
    expect(modalExcelReabierto.getByRole('checkbox', { name: 'Costo de reposición' })).toBeChecked();
  });
});
