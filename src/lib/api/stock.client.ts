import { StockItem } from '../types/Stock';
import { apiFetch } from '../apiFetch';
import { errorCatalogo } from './apiError';

export function mapApiProductoSucursalToStockItem(apiData: any): StockItem {
  const costoArs = apiData.costo_reposicion_resuelto
    ? apiData.costo_reposicion_resuelto.ars
    : apiData.costo_reposicion_ars_resuelto ?? apiData.costo_reposicion;
  return {
    id: apiData.id,
    productoId: apiData.producto_id,
    sucursalId: apiData.sucursal_id,
    sucursalNombre: apiData.sucursal_nombre ?? '',
    
    codigo: apiData.producto_codigo ?? '',
    nombre: apiData.producto_nombre ?? '',
    marca: apiData.producto_marca ?? '',
    modelo: apiData.producto_modelo ?? '',
    imagenUrl: apiData.producto_imagen_url ?? '',
    subtipoId: apiData.producto_subtipo_id ?? '',
    precioBase: apiData.producto_precio_base != null ? Number(apiData.producto_precio_base) : null,
    costoReposicionBase: apiData.producto_costo_reposicion_base != null ? Number(apiData.producto_costo_reposicion_base) : null,
    costoGlobal: apiData.producto_costo_reposicion_resuelto,
    descuentoBase: apiData.producto_descuento_base != null ? Number(apiData.producto_descuento_base) : null,

    activo: (apiData.habilitado ?? true) && (apiData.producto_activo ?? true),
    costoReposicion: costoArs != null ? Number(costoArs) : null,
    costo: apiData.costo_reposicion_resuelto,
    costoDesdeProducto: apiData.costo_desde_producto === true,
    precioVentaArs: (apiData.precio_resuelto ? apiData.precio_resuelto.ars : apiData.precio_venta_ars) != null ? Number(apiData.precio_resuelto ? apiData.precio_resuelto.ars : apiData.precio_venta_ars) : null,
    precioVentaUsd: (apiData.precio_resuelto ? apiData.precio_resuelto.usd : apiData.precio_venta_usd) != null ? Number(apiData.precio_resuelto ? apiData.precio_resuelto.usd : apiData.precio_venta_usd) : null,
    precio: apiData.precio_resuelto,
    precioGlobal: apiData.producto_precio_resuelto,
    precioDesdeProducto: apiData.precio_desde_producto === true,
    contextoMonetario: apiData.contexto_monetario,
    precioHeredado: { ars: apiData.precio_venta_ars_heredado ?? null, usd: apiData.precio_venta_usd_heredado ?? null },
    iva: apiData.iva != null ? Number(apiData.iva) : 21,
    margenMinimo: apiData.margen_minimo ? Number(apiData.margen_minimo) : 0,
    descuento: apiData.descuento != null ? Number(apiData.descuento) : null,
    stockMinimo: apiData.stock_minimo ?? 0,
    cantidadDisponible: apiData.cantidad_disponible ?? 0,
    cantidadReservada: apiData.cantidad_reservada ?? 0,
  };
}

export const stockClient = {
  obtenerTodos: async (params?: { operativo?: boolean; sucursalId?: string }): Promise<StockItem[]> => {
    const query = new URLSearchParams();
    if (params?.operativo) query.set('operativo', 'true');
    if (params?.sucursalId) query.set('sucursalId', params.sucursalId);
    const serialized = query.toString();
    const suffix = serialized ? `?${serialized}` : '';
    const res = await apiFetch(`/api/producto-sucursal${suffix}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar stock');
    
    const json = await res.json();
    if (json.status === 'success' && Array.isArray(json.data)) {
      return json.data.map(mapApiProductoSucursalToStockItem);
    }
    return [];
  },

  obtenerPorId: async (id: string): Promise<StockItem | null> => {
    const res = await apiFetch(`/api/producto-sucursal/${id}`);
    if (!res.ok) return errorCatalogo(res, 'El recurso de stock no está disponible.');

    const json = await res.json();
    if (json.status === 'success' && json.data) {
      return mapApiProductoSucursalToStockItem(json.data);
    }
    return null;
  },

  obtenerPaginado: async (params: {
    limit: number;
    offset: number;
    search?: string;
    sucursalId?: string;
    operativo?: boolean;
  }): Promise<{ data: StockItem[]; hasMore: boolean }> => {
    const searchParams = new URLSearchParams();
    searchParams.set('limit', String(params.limit));
    searchParams.set('offset', String(params.offset));
    if (params.search) searchParams.set('search', params.search);
    if (params.sucursalId) searchParams.set('sucursalId', params.sucursalId);
    if (params.operativo) searchParams.set('operativo', 'true');

    const res = await apiFetch(`/api/producto-sucursal?${searchParams}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar stock');

    const json = await res.json();
    return {
      data: Array.isArray(json.data) ? json.data.map(mapApiProductoSucursalToStockItem) : [],
      hasMore: json.page?.hasMore ?? false,
    };
  },

  obtenerPaginadoConTotal: async (params: {
    page: number;
    limit: number;
    search?: string;
    sucursalId?: string;
    sort?: { sortBy: string; sortDir: 'asc' | 'desc' }[];
    filtros?: Record<string, string>;
  }): Promise<{ data: StockItem[]; page: number; totalPages: number; total: number }> => {
    const searchParams = new URLSearchParams();
    searchParams.set('page', String(params.page));
    searchParams.set('limit', String(params.limit));
    if (params.search) searchParams.set('search', params.search);
    if (params.sucursalId) searchParams.set('sucursalId', params.sucursalId);
    if (params.sort && params.sort.length > 0) {
      searchParams.set('sortBy', params.sort.map((c) => c.sortBy).join(','));
      searchParams.set('sortDir', params.sort.map((c) => c.sortDir).join(','));
    }
    if (params.filtros) {
      for (const [key, value] of Object.entries(params.filtros)) {
        if (value) searchParams.set(`filtro_${key}`, value);
      }
    }

    const res = await apiFetch(`/api/producto-sucursal?${searchParams}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar stock');

    const json = await res.json();
    return {
      data: Array.isArray(json.data) ? json.data.map(mapApiProductoSucursalToStockItem) : [],
      page: json.page?.page ?? 1,
      totalPages: json.page?.totalPages ?? 1,
      total: json.page?.total ?? 0,
    };
  },

  obtenerValoresUnicos: async (campo: string): Promise<string[]> => {
    const res = await apiFetch(`/api/producto-sucursal/valores-unicos?campo=${encodeURIComponent(campo)}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar valores únicos');
    const json = await res.json();
    return Array.isArray(json.data) ? json.data : [];
  },

  crear: async (data: Record<string, unknown>): Promise<StockItem> => {
    const res = await apiFetch('/api/producto-sucursal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      return errorCatalogo(res, 'Error al crear stock');
    }
    const json = await res.json();
    return mapApiProductoSucursalToStockItem(json.data);
  },

  actualizar: async (id: string, data: Record<string, unknown>): Promise<StockItem> => {
    const res = await apiFetch(`/api/producto-sucursal/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      return errorCatalogo(res, 'Error al actualizar stock');
    }
    const json = await res.json();
    return mapApiProductoSucursalToStockItem(json.data);
  },

  eliminar: async (id: string): Promise<void> => {
    const res = await apiFetch(`/api/producto-sucursal/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      return errorCatalogo(res, 'No se pudo eliminar la configuración de stock');
    }
  },
};
