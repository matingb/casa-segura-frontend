import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ListaPreciosCliente } from '../../../../../lib/types/ListaPreciosCliente';
import { useListaPreciosCliente } from './useListaPreciosCliente';

const mocks = vi.hoisted(() => ({
  listaCliente: vi.fn(),
}));

vi.mock('../../../../../lib/api/descuento-engine.client', () => ({
  descuentoEngineClient: { listaCliente: mocks.listaCliente },
}));

vi.mock('../../../../../lib/hooks/useCotizacionSucursal', () => ({
  useCotizacionSucursal: () => ({ revision: 1, cargando: false }),
}));

function lista(clienteId: string, sucursalId: string): ListaPreciosCliente {
  return {
    items: [],
    contexto_monetario: { cotizacion_usd_ars: null, cotizacion_version: 'v1', actualizada_at: null, origen: 'TENANT', sucursal_id: null },
    sucursal: { id: sucursalId, nombre: sucursalId },
    cliente: { id: clienteId, nombre: clienteId, descuento_porcentaje: 0, regionNombre: null, regionDescuento: null },
  };
}

describe('useListaPreciosCliente', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listaCliente.mockImplementation(async (sucursalId: string, clienteId: string) => lista(clienteId, sucursalId));
  });

  it('no vuelve a consultar por arrays equivalentes ni por controles locales', async () => {
    const { result, rerender } = renderHook(
      ({ sucursales }) => useListaPreciosCliente({ clienteId: 'c1', sucursales }),
      { initialProps: { sucursales: [{ id: 's1', nombre: 'Centro' }] } },
    );
    await waitFor(() => expect(mocks.listaCliente).toHaveBeenCalledTimes(1));

    rerender({ sucursales: [{ id: 's1', nombre: 'Centro actualizado' }] });
    act(() => {
      result.current.setBusqueda('producto');
      result.current.setSoloPendientes(true);
    });

    await waitFor(() => expect(result.current.busqueda).toBe('producto'));
    expect(mocks.listaCliente).toHaveBeenCalledTimes(1);
  });

  it('invalida y carga al cambiar de cliente o PDV', async () => {
    const sucursales = [{ id: 's1', nombre: 'Centro' }, { id: 's2', nombre: 'Norte' }];
    const { result, rerender } = renderHook(
      ({ clienteId }) => useListaPreciosCliente({ clienteId, sucursales }),
      { initialProps: { clienteId: 'c1' } },
    );
    await waitFor(() => expect(mocks.listaCliente).toHaveBeenCalledTimes(1));
    expect(mocks.listaCliente).toHaveBeenLastCalledWith('s1', 'c1');

    act(() => result.current.setSucursalId('s2'));
    await waitFor(() => expect(mocks.listaCliente).toHaveBeenCalledTimes(2));
    expect(mocks.listaCliente).toHaveBeenLastCalledWith('s2', 'c1');

    rerender({ clienteId: 'c2' });
    await waitFor(() => expect(mocks.listaCliente).toHaveBeenCalledTimes(3));
    expect(mocks.listaCliente).toHaveBeenLastCalledWith('s2', 'c2');
  });

  it('filtra por categoría y subcategoría multiselección y limpia subcategorías incompatibles', async () => {
    mocks.listaCliente.mockResolvedValue({
      ...lista('c1', 's1'),
      items: [
        { id: '1', productoId: 'p1', codigo: 'C1', nombre: 'Cámara IP', tipoNombre: 'Videovigilancia', subtipoNombre: 'Cámaras', precioListaArs: 100, descuentoTotalPorcentaje: 0, precioFinalArs: 100, precioFinalUsd: null, descuentosDetalle: [], precioSinTope: 100, precioMinimo: 50, costoReposicion: 50, margenMinimo: 0, noAlcanzaMargen: false },
        { id: '2', productoId: 'p2', codigo: 'C2', nombre: 'DVR 8 canales', tipoNombre: 'Videovigilancia', subtipoNombre: 'Grabadores', precioListaArs: 200, descuentoTotalPorcentaje: 0, precioFinalArs: 200, precioFinalUsd: null, descuentosDetalle: [], precioSinTope: 200, precioMinimo: 100, costoReposicion: 100, margenMinimo: 0, noAlcanzaMargen: false },
        { id: '3', productoId: 'p3', codigo: 'A1', nombre: 'Sensor PIR', tipoNombre: 'Alarmas', subtipoNombre: 'Sensores', precioListaArs: 50, descuentoTotalPorcentaje: 0, precioFinalArs: 50, precioFinalUsd: null, descuentosDetalle: [], precioSinTope: 50, precioMinimo: 20, costoReposicion: 20, margenMinimo: 0, noAlcanzaMargen: false },
      ],
    });

    const { result } = renderHook(() => useListaPreciosCliente({ clienteId: 'c1', sucursales: [{ id: 's1', nombre: 'Centro' }] }));
    await waitFor(() => expect(result.current.items).toHaveLength(3));

    expect(result.current.filterOptions.categoria.map((o) => o.value)).toEqual(['Alarmas', 'Videovigilancia']);
    expect(result.current.filterOptions.subtipo.map((o) => o.value)).toEqual(['Cámaras', 'Grabadores', 'Sensores']);

    act(() => result.current.onFilterChange('categoria', JSON.stringify(['Videovigilancia'])));
    expect(result.current.filtroActivo).toBe(true);
    expect(result.current.itemsFiltrados.map((i) => i.codigo)).toEqual(['C1', 'C2']);
    expect(result.current.filterOptions.subtipo.map((o) => o.value)).toEqual(['Cámaras', 'Grabadores']);

    act(() => result.current.onFilterChange('subtipo', JSON.stringify(['Cámaras'])));
    expect(result.current.itemsFiltrados.map((i) => i.codigo)).toEqual(['C1']);

    // Cambiar categoría a Alarmas descarta 'Cámaras' automáticamente porque no pertenece a Alarmas.
    act(() => result.current.onFilterChange('categoria', JSON.stringify(['Alarmas'])));
    expect(result.current.filters.subtipo).toBe('');
    expect(result.current.itemsFiltrados.map((i) => i.codigo)).toEqual(['A1']);
  });
});
