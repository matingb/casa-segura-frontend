import {
  PedidoReposicion,
  PedidoReposicionCrearInput,
  PedidoReposicionDetalle,
  PedidoReposicionItem,
  PedidoReposicionCompraVinculada,
} from '../types/PedidoReposicion';
import { apiFetch } from '../apiFetch';
import { errorCatalogo } from './cotizacion.client';

function mapApiItem(raw: any): PedidoReposicionItem {
  const cantidad = raw.cantidad !== undefined ? Number(raw.cantidad) : 0;
  const cantidadComprada = raw.cantidad_comprada !== undefined ? Number(raw.cantidad_comprada) : 0;
  return {
    id: raw.id ?? '',
    productoSucursalId: raw.producto_sucursal_id ?? '',
    productoId: raw.producto_id ?? '',
    productoCodigo: raw.producto_codigo ?? '',
    productoNombre: raw.producto_nombre ?? '',
    productoMarca: raw.producto_marca ?? undefined,
    productoModelo: raw.producto_modelo ?? undefined,
    cantidad,
    cantidadComprada,
    cantidadTrasladada: Number(raw.cantidad_trasladada ?? 0),
    cantidadPendiente: raw.cantidad_pendiente !== undefined
      ? Number(raw.cantidad_pendiente)
      : Math.max(0, cantidad - cantidadComprada),
    cantidadDisponible: raw.cantidad_disponible !== undefined ? Number(raw.cantidad_disponible) : undefined,
    costoReposicionArs: raw.costo_reposicion_ars !== null && raw.costo_reposicion_ars !== undefined
      ? Number(raw.costo_reposicion_ars)
      : null,
  };
}

function mapApiCompra(raw: any): PedidoReposicionCompraVinculada {
  return {
    id: raw.id,
    fecha: raw.fecha ?? '',
    estadoFinanciero: raw.estado_financiero ?? undefined,
    cancelledAt: raw.cancelled_at ?? undefined,
    totalArs: raw.total_ars !== null && raw.total_ars !== undefined ? Number(raw.total_ars) : undefined,
    numeroRemito: raw.numero_remito ?? undefined,
    numeroFactura: raw.numero_factura ?? undefined,
    proveedorNombre: raw.proveedor_nombre ?? '',
  };
}

export function mapApiToPedidoReposicion(raw: any): PedidoReposicion {
  const items = Array.isArray(raw.items) ? raw.items.map(mapApiItem) : undefined;
  return {
    id:                 raw.id,
    tenantId:           raw.tenant_id ?? '',
    sucursalId:         raw.sucursal_id ?? '',
    productoSucursalId: raw.producto_sucursal_id ?? items?.[0]?.productoSucursalId ?? '',
    usuarioId:          raw.usuario_id ?? '',
    proveedorId:        raw.proveedor_id ?? undefined,
    cantidad:           raw.cantidad !== undefined ? Number(raw.cantidad) : 0,
    estado:             raw.estado ?? '',
    fecha:              raw.fecha ?? '',
    productoNombre:     raw.producto_nombre ?? '',
    productoCodigo:     raw.producto_codigo ?? '',
    sucursalNombre:     raw.sucursal_nombre ?? '',
    usuarioNombre:      raw.usuario_nombre ?? '',
    proveedorNombre:    raw.proveedor_nombre ?? undefined,
    comprasCount:       raw.compras_count !== undefined ? Number(raw.compras_count) : undefined,
    items,
  };
}

export function mapApiToPedidoReposicionDetalle(raw: any): PedidoReposicionDetalle {
  const base = mapApiToPedidoReposicion(raw);
  return {
    ...base,
    items: Array.isArray(raw.items) ? raw.items.map(mapApiItem) : [],
    traslados: Array.isArray(raw.traslados) ? raw.traslados : [],
    compras: Array.isArray(raw.compras) ? raw.compras.map(mapApiCompra) : [],
  };
}

export const pedidoReposicionClient = {
  obtenerTodos: async (): Promise<PedidoReposicion[]> => {
    const res = await apiFetch('/api/pedidos-reposicion');
    if (!res.ok) return errorCatalogo(res, 'Error al cargar pedidos de reposición');
    const json = await res.json();
    if (json.status === 'success' && Array.isArray(json.data)) {
      return json.data.map(mapApiToPedidoReposicion);
    }
    return [];
  },

  obtenerPorId: async (id: string): Promise<PedidoReposicionDetalle | null> => {
    const res = await apiFetch(`/api/pedidos-reposicion/${id}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar el pedido de reposición');
    const json = await res.json();
    if (json.status === 'success' && json.data) {
      return mapApiToPedidoReposicionDetalle(json.data);
    }
    return null;
  },

  obtenerPaginado: async (params: {
    limit: number;
    offset: number;
    sucursalId?: string;
  }): Promise<{ data: PedidoReposicion[]; hasMore: boolean }> => {
    const searchParams = new URLSearchParams();
    searchParams.set('limit', String(params.limit));
    searchParams.set('offset', String(params.offset));
    if (params.sucursalId) searchParams.set('sucursalId', params.sucursalId);

    const res = await apiFetch(`/api/pedidos-reposicion?${searchParams}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar pedidos de reposición');

    const json = await res.json();
    return {
      data: Array.isArray(json.data) ? json.data.map(mapApiToPedidoReposicion) : [],
      hasMore: json.page?.hasMore ?? false,
    };
  },

  obtenerPaginadoConTotal: async (params: {
    page: number;
    limit: number;
    sucursalId?: string;
    sort?: { sortBy: string; sortDir: 'asc' | 'desc' }[];
    filtros?: Record<string, string>;
  }): Promise<{ data: PedidoReposicion[]; page: number; totalPages: number; total: number }> => {
    const searchParams = new URLSearchParams();
    searchParams.set('page', String(params.page));
    searchParams.set('limit', String(params.limit));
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

    const res = await apiFetch(`/api/pedidos-reposicion?${searchParams}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar pedidos de reposición');

    const json = await res.json();
    return {
      data: Array.isArray(json.data) ? json.data.map(mapApiToPedidoReposicion) : [],
      page: json.page?.page ?? 1,
      totalPages: json.page?.totalPages ?? 1,
      total: json.page?.total ?? 0,
    };
  },

  obtenerValoresUnicos: async (campo: string): Promise<string[]> => {
    const res = await apiFetch(`/api/pedidos-reposicion/valores-unicos?campo=${encodeURIComponent(campo)}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar valores únicos');
    const json = await res.json();
    return Array.isArray(json.data) ? json.data : [];
  },

  crear: async (input: PedidoReposicionCrearInput): Promise<PedidoReposicionDetalle> => {
    const res = await apiFetch('/api/pedidos-reposicion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sucursal_id: input.sucursalId,
        proveedor_id: input.proveedorId ?? null,
        items: input.items.map((item) => ({
          producto_sucursal_id: item.productoSucursalId,
          cantidad: item.cantidad,
        })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'Error al crear el pedido de reposición');
    const json = await res.json();
    return mapApiToPedidoReposicionDetalle(json.data);
  },
};
