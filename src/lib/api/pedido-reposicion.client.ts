import {
  CantidadLineaInput,
  ContextoActivoReposicion,
  ContextoUsuarioReposicion,
  DemandaProductoCompras,
  DesgloseBucketsPedido,
  EstadoLogisticoPedido,
  LoteCompraRequest,
  LoteCompraResultado,
  LoteTrasladoRequest,
  NivelUrgencia,
  OrdenReposicion,
  PedidoReposicion,
  PedidoReposicionActualizarInput,
  PedidoReposicionCompraVinculada,
  PedidoReposicionCrearInput,
  PedidoReposicionDetalle,
  PedidoReposicionItem,
  RemitoReposicion,
  ResumenCantidadesPedido,
} from '../types/PedidoReposicion';
import { apiFetch } from '../apiFetch';
import { errorCatalogo } from './cotizacion.client';

function mapDesglose(raw: any, fallbackCantidad = 0): DesgloseBucketsPedido {
  if (raw && typeof raw === 'object') {
    return {
      sinStock: Number(raw.sin_stock ?? 0),
      sinEnviar: Number(raw.asignado_sin_enviar ?? 0),
      enviado: Number(raw.enviado ?? 0),
      recibido: Number(raw.recibido ?? 0),
    };
  }
  return {
    sinStock: fallbackCantidad,
    sinEnviar: 0,
    enviado: 0,
    recibido: 0,
  };
}

function mapApiItem(raw: any): PedidoReposicionItem {
  const cantidad = raw.cantidad !== undefined ? Number(raw.cantidad) : 0;
  const cantidadAsignada = raw.cantidad_asignada !== undefined ? Number(raw.cantidad_asignada) : 0;
  const cantidadEnviada = raw.cantidad_enviada !== undefined ? Number(raw.cantidad_enviada) : 0;
  const cantidadRecibida = raw.cantidad_recibida !== undefined ? Number(raw.cantidad_recibida) : 0;
  const desglose = raw.desglose_estados
    ? mapDesglose(raw.desglose_estados)
    : {
        sinStock: Math.max(0, cantidad - cantidadAsignada),
        sinEnviar: Math.max(0, cantidadAsignada - cantidadEnviada),
        enviado: Math.max(0, cantidadEnviada - cantidadRecibida),
        recibido: cantidadRecibida,
      };

  const item: PedidoReposicionItem = {
    id: raw.id ?? '',
    productoSucursalId: raw.producto_sucursal_id ?? '',
    productoId: raw.producto_id ?? '',
    productoCodigo: raw.producto_codigo ?? '',
    productoNombre: raw.producto_nombre ?? '',
    productoMarca: raw.producto_marca ?? undefined,
    productoModelo: raw.producto_modelo ?? undefined,
    productoPresentacion: raw.producto_presentacion ?? undefined,
    cantidad,
    cantidadAsignada,
    cantidadEnviada,
    cantidadRecibida,
    cantidadPendiente:
      raw.cantidad_pendiente !== undefined
        ? Number(raw.cantidad_pendiente)
        : Math.max(0, cantidad - cantidadRecibida),
    desgloseEstados: desglose,
    cantidadDisponible:
      raw.cantidad_disponible !== undefined ? Number(raw.cantidad_disponible) : undefined,
    costoReposicionArs:
      raw.costo_reposicion_ars !== null && raw.costo_reposicion_ars !== undefined
        ? Number(raw.costo_reposicion_ars)
        : null,
  };

  if ('cantidad_en_compra' in raw && raw.cantidad_en_compra !== undefined) {
    item.cantidadEnCompra = Number(raw.cantidad_en_compra);
  }
  if ('pendiente_compras' in raw && raw.pendiente_compras !== undefined) {
    item.pendienteCompras = Number(raw.pendiente_compras);
  }
  if ('estado_compras' in raw && raw.estado_compras !== undefined) {
    item.estadoCompras = raw.estado_compras;
  }
  if ('procesado_compras_at' in raw) {
    item.procesadoComprasAt = raw.procesado_compras_at ?? null;
  }
  if ('nota_compras' in raw) {
    item.notaCompras = raw.nota_compras ?? null;
  }
  if ('cantidad_comprada' in raw && raw.cantidad_comprada !== undefined) {
    item.cantidadComprada = Number(raw.cantidad_comprada);
  }
  if ('cantidad_trasladada' in raw && raw.cantidad_trasladada !== undefined) {
    item.cantidadTrasladada = Number(raw.cantidad_trasladada);
  }

  return item;
}

function mapApiCompra(raw: any): PedidoReposicionCompraVinculada {
  return {
    id: raw.id,
    numero: raw.numero ?? undefined,
    fecha: raw.fecha ?? '',
    estadoFinanciero: raw.estado_financiero ?? undefined,
    estadoStock: raw.estado_stock ?? undefined,
    cancelledAt: raw.cancelled_at ?? undefined,
    totalArs:
      raw.total_ars !== null && raw.total_ars !== undefined ? Number(raw.total_ars) : undefined,
    numeroRemito: raw.numero_remito ?? undefined,
    numeroFactura: raw.numero_factura ?? undefined,
    proveedorNombre: raw.proveedor_nombre ?? '',
  };
}

function mapApiRemito(raw: any): RemitoReposicion {
  return {
    id: raw.id,
    numeroRemito: raw.numero_remito ?? '',
    trasladoOperacionId: raw.traslado_operacion_id ?? '',
    fecha: raw.fecha ?? '',
    enviadoPorNombre: raw.enviado_por_nombre ?? undefined,
    etapa: raw.etapa ?? undefined,
    lineas: Array.isArray(raw.lineas)
      ? raw.lineas.map((l: any) => ({
          id: l.id ?? '',
          pedidoReposicionDetalleId: l.pedido_reposicion_detalle_id ?? '',
          productoId: l.producto_id ?? '',
          productoCodigo: l.producto_codigo ?? '',
          productoNombre: l.producto_nombre ?? '',
          cantidadEnviada: Number(l.cantidad_enviada ?? 0),
          cantidadRecibida: Number(l.cantidad_recibida ?? 0),
        }))
      : [],
  };
}

export function mapApiToPedidoReposicion(raw: any): PedidoReposicion {
  const items = Array.isArray(raw.items) ? raw.items.map(mapApiItem) : undefined;
  const cantidad = raw.cantidad !== undefined ? Number(raw.cantidad) : 0;
  const desglose = mapDesglose(raw.desglose_estados, cantidad);
  const rc = raw.resumen_cantidades ?? {};
  const resumen: ResumenCantidadesPedido = {
    solicitado: Number(rc.solicitado ?? cantidad),
    asignado: Number(rc.asignado ?? 0),
    enviado: Number(rc.enviado ?? 0),
    recibido: Number(rc.recibido ?? 0),
    sinStock: Number(rc.sin_stock ?? desglose.sinStock),
    listoParaEnviar: Number(rc.listo_para_enviar ?? desglose.sinEnviar),
    enTransito: Number(rc.en_transito ?? desglose.enviado),
    ...(rc.en_compra !== undefined ? { enCompra: Number(rc.en_compra) } : {}),
  };

  return {
    id: raw.id,
    numero: raw.numero ?? `#${String(raw.id ?? '').slice(0, 6)}`,
    tenantId: raw.tenant_id ?? '',
    sucursalId: raw.sucursal_id ?? '',
    productoSucursalId: raw.producto_sucursal_id ?? items?.[0]?.productoSucursalId ?? '',
    usuarioId: raw.usuario_id ?? '',
    ...(raw.proveedor_id !== undefined && raw.proveedor_id !== null
      ? { proveedorId: raw.proveedor_id }
      : {}),
    cantidad,
    urgencia: (raw.urgencia ?? 'media') as NivelUrgencia,
    notas: raw.notas ?? undefined,
    enRevision: Boolean(raw.en_revision),
    enRevisionAt: raw.en_revision_at ?? undefined,
    asignadoAt: raw.asignado_at ?? undefined,
    enviadoAt: raw.enviado_at ?? undefined,
    recibidoAt: raw.recibido_at ?? undefined,
    estado: raw.estado ?? 'sin_stock',
    estadosCoincidentes: Array.isArray(raw.estados_coincidentes)
      ? raw.estados_coincidentes
      : [(raw.estado ?? 'sin_stock') as EstadoLogisticoPedido],
    desgloseEstados: desglose,
    editablePorPdv:
      raw.editable_por_pdv !== undefined ? Boolean(raw.editable_por_pdv) : !raw.en_revision,
    resumenCantidades: resumen,
    fecha: raw.fecha ?? '',
    productoNombre: raw.producto_nombre ?? '',
    productoCodigo: raw.producto_codigo ?? '',
    sucursalNombre: raw.sucursal_nombre ?? '',
    usuarioNombre: raw.usuario_nombre ?? '',
    ...(raw.proveedor_nombre !== undefined && raw.proveedor_nombre !== null
      ? { proveedorNombre: raw.proveedor_nombre }
      : {}),
    ...(raw.compras_count !== undefined ? { comprasCount: Number(raw.compras_count) } : {}),
    items,
  };
}

export function mapApiToPedidoReposicionDetalle(raw: any): PedidoReposicionDetalle {
  const base = mapApiToPedidoReposicion(raw);
  return {
    ...base,
    items: Array.isArray(raw.items) ? raw.items.map(mapApiItem) : [],
    traslados: Array.isArray(raw.traslados) ? raw.traslados : [],
    remitos: Array.isArray(raw.remitos) ? raw.remitos.map(mapApiRemito) : [],
    compras: Array.isArray(raw.compras) ? raw.compras.map(mapApiCompra) : [],
  };
}

function mapApiDemandaCompras(raw: any): DemandaProductoCompras {
  return {
    productoId: raw.producto_id,
    productoCodigo: raw.producto_codigo ?? '',
    productoNombre: raw.producto_nombre ?? '',
    productoMarca: raw.producto_marca ?? undefined,
    productoModelo: raw.producto_modelo ?? undefined,
    productoPresentacion: raw.producto_presentacion ?? undefined,
    costoReposicionArs:
      raw.costo_reposicion_ars !== null && raw.costo_reposicion_ars !== undefined
        ? Number(raw.costo_reposicion_ars)
        : null,
    costoReposicionUsd:
      raw.costo_reposicion_usd !== null && raw.costo_reposicion_usd !== undefined
        ? Number(raw.costo_reposicion_usd)
        : null,
    monedaCosto: raw.moneda_costo ?? 'ARS',
    stockCentralDisponible: Number(raw.stock_central_disponible ?? 0),
    stockCentralReservado: Number(raw.stock_central_reservado ?? 0),
    totalSolicitado: Number(raw.total_solicitado ?? 0),
    faltante: Number(raw.faltante ?? 0),
    cantidadPedidos: Number(raw.cantidad_pedidos ?? 0),
    fechaMasAntigua: raw.fecha_mas_antigua ?? '',
    urgenciaMaxima: (raw.urgencia_maxima ?? 'baja') as NivelUrgencia,
    lineas: Array.isArray(raw.lineas)
      ? raw.lineas.map((l: any) => ({
          lineaId: l.linea_id,
          pedidoId: l.pedido_id,
          pedidoNumero: l.pedido_numero ?? '',
          sucursalId: l.sucursal_id,
          sucursalNombre: l.sucursal_nombre ?? '',
          fecha: l.fecha ?? '',
          urgencia: (l.urgencia ?? 'media') as NivelUrgencia,
          cantidadSolicitada: Number(l.cantidad_solicitada ?? 0),
          cantidadYaCubierta: Number(l.cantidad_ya_cubierta ?? 0),
          cantidadPendiente: Number(l.cantidad_pendiente ?? 0),
        }))
      : [],
  };
}

function aplicarContextoParams(
  searchParams: URLSearchParams,
  contexto?: ContextoActivoReposicion
): void {
  if (!contexto) return;
  searchParams.set('modo', contexto.modo);
  if (contexto.contextoSucursalId) {
    searchParams.set('contextoSucursalId', contexto.contextoSucursalId);
  }
}

export const pedidoReposicionClient = {
  obtenerContexto: async (): Promise<ContextoUsuarioReposicion> => {
    const res = await apiFetch('/api/pedidos-reposicion/contexto');
    if (!res.ok) return errorCatalogo(res, 'Error al cargar contexto de reposición');
    const json = await res.json();
    const raw = json.data ?? {};
    return {
      tieneAccesoCentral: Boolean(raw.tiene_acceso_central),
      centralSucursal: raw.central_sucursal ?? null,
      pdvsAsignados: Array.isArray(raw.pdvs_asignados) ? raw.pdvs_asignados : [],
      sucursalesDisponibles: Array.isArray(raw.sucursales_disponibles)
        ? raw.sucursales_disponibles
        : [],
    };
  },

  obtenerTodos: async (params?: {
    contexto?: ContextoActivoReposicion;
    sucursalId?: string;
    search?: string;
    urgencia?: NivelUrgencia;
    estados?: EstadoLogisticoPedido[];
    orden?: OrdenReposicion;
  }): Promise<PedidoReposicion[]> => {
    const searchParams = new URLSearchParams();
    aplicarContextoParams(searchParams, params?.contexto);
    if (params?.sucursalId) searchParams.set('sucursalId', params.sucursalId);
    if (params?.search?.trim()) searchParams.set('search', params.search.trim());
    if (params?.urgencia) searchParams.set('urgencia', params.urgencia);
    if (params?.estados && params.estados.length > 0) {
      searchParams.set('estados', params.estados.join(','));
    }
    if (params?.orden) searchParams.set('orden', params.orden);

    const qs = searchParams.toString();
    const res = await apiFetch(qs ? `/api/pedidos-reposicion?${qs}` : '/api/pedidos-reposicion');
    if (!res.ok) return errorCatalogo(res, 'Error al cargar pedidos de reposición');
    const json = await res.json();
    if (json.status === 'success' && Array.isArray(json.data)) {
      return json.data.map(mapApiToPedidoReposicion);
    }
    return [];
  },

  obtenerPorId: async (
    id: string,
    contexto?: ContextoActivoReposicion
  ): Promise<PedidoReposicionDetalle | null> => {
    const searchParams = new URLSearchParams();
    aplicarContextoParams(searchParams, contexto);
    const qs = searchParams.toString();
    const res = await apiFetch(
      qs ? `/api/pedidos-reposicion/${id}?${qs}` : `/api/pedidos-reposicion/${id}`
    );
    if (!res.ok) return errorCatalogo(res, 'Error al cargar el pedido de reposición');
    const json = await res.json();
    if (json.status === 'success' && json.data) {
      return mapApiToPedidoReposicionDetalle(json.data);
    }
    return null;
  },

  obtenerComprasAgregadas: async (params?: {
    search?: string;
    sucursalId?: string;
    urgencia?: NivelUrgencia;
    orden?: OrdenReposicion;
  }): Promise<DemandaProductoCompras[]> => {
    const searchParams = new URLSearchParams();
    if (params?.search?.trim()) searchParams.set('search', params.search.trim());
    if (params?.sucursalId) searchParams.set('sucursalId', params.sucursalId);
    if (params?.urgencia) searchParams.set('urgencia', params.urgencia);
    if (params?.orden) searchParams.set('orden', params.orden);
    const qs = searchParams.toString();
    const res = await apiFetch(
      qs ? `/api/pedidos-reposicion/compras?${qs}` : '/api/pedidos-reposicion/compras'
    );
    if (!res.ok) return errorCatalogo(res, 'Error al cargar la demanda agregada de compras');
    const json = await res.json();
    return Array.isArray(json.data) ? json.data.map(mapApiDemandaCompras) : [];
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
    const res = await apiFetch(
      `/api/pedidos-reposicion/valores-unicos?campo=${encodeURIComponent(campo)}`
    );
    if (!res.ok) return errorCatalogo(res, 'Error al cargar valores únicos');
    const json = await res.json();
    return Array.isArray(json.data) ? json.data : [];
  },

  crear: async (
    input: PedidoReposicionCrearInput,
    contexto?: ContextoActivoReposicion
  ): Promise<PedidoReposicionDetalle> => {
    const res = await apiFetch('/api/pedidos-reposicion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sucursal_id: input.sucursalId,
        proveedor_id: input.proveedorId ?? null,
        urgencia: input.urgencia ?? 'media',
        notas: input.notas ?? null,
        ...(contexto
          ? { modo: contexto.modo, contexto_sucursal_id: contexto.contextoSucursalId }
          : {}),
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

  actualizar: async (
    id: string,
    input: PedidoReposicionActualizarInput,
    contexto?: ContextoActivoReposicion
  ): Promise<PedidoReposicionDetalle> => {
    const res = await apiFetch(`/api/pedidos-reposicion/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        urgencia: input.urgencia,
        notas: input.notas ?? null,
        ...(contexto
          ? { modo: contexto.modo, contexto_sucursal_id: contexto.contextoSucursalId }
          : {}),
        items: input.items.map((item) => ({
          producto_sucursal_id: item.productoSucursalId,
          cantidad: item.cantidad,
        })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'Error al actualizar el pedido de reposición');
    const json = await res.json();
    return mapApiToPedidoReposicionDetalle(json.data);
  },

  marcarEnRevision: async (id: string): Promise<PedidoReposicionDetalle> => {
    const res = await apiFetch(`/api/pedidos-reposicion/${id}/en-revision`, {
      method: 'POST',
    });
    if (!res.ok) return errorCatalogo(res, 'Error al marcar el pedido En Revisión');
    const json = await res.json();
    return mapApiToPedidoReposicionDetalle(json.data);
  },

  asignarTrasladoLote: async (
    input: LoteTrasladoRequest
  ): Promise<{
    productosProcesados: number;
    unidadesAsignadas: number;
    pedidosActualizados: number;
  }> => {
    const res = await apiFetch('/api/pedidos-reposicion/lote/trasladar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productos: input.productos.map((p) => ({
          producto_id: p.productoId,
          asignaciones: p.asignaciones.map((a) => ({
            linea_id: a.lineaId,
            cantidad: a.cantidad,
          })),
        })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'Error al asignar stock para traslado');
    const json = await res.json();
    return {
      productosProcesados: Number(json.data?.productos_procesados ?? 0),
      unidadesAsignadas: Number(json.data?.unidades_asignadas ?? 0),
      pedidosActualizados: Number(json.data?.pedidos_actualizados ?? 0),
    };
  },

  comprarYAsignarLote: async (input: LoteCompraRequest): Promise<LoteCompraResultado> => {
    const res = await apiFetch('/api/pedidos-reposicion/lote/comprar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        proveedor_id: input.proveedorId,
        numero_remito: input.numeroRemito ?? null,
        numero_factura: input.numeroFactura ?? null,
        productos: input.productos.map((p) => ({
          producto_id: p.productoId,
          cantidad_comprar: p.cantidadComprar,
          costo_unit_ars: p.costoUnitArs ?? null,
          asignaciones: p.asignaciones.map((a) => ({
            linea_id: a.lineaId,
            cantidad: a.cantidad,
          })),
        })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'Error al registrar la orden de compra y asignación');
    const json = await res.json();
    return {
      compraOperacionId: json.data?.compra_operacion_id ?? '',
      compraNumero: json.data?.compra_numero ?? '',
      productosComprados: Number(json.data?.productos_comprados ?? 0),
      unidadesCompradas: Number(json.data?.unidades_compradas ?? 0),
      unidadesAsignadas: Number(json.data?.unidades_asignadas ?? 0),
      excedenteStock: Number(json.data?.excedente_stock ?? 0),
      pedidosActualizados: Number(json.data?.pedidos_actualizados ?? 0),
    };
  },

  liberarReservas: async (
    id: string,
    items: CantidadLineaInput[]
  ): Promise<PedidoReposicionDetalle> => {
    const res = await apiFetch(`/api/pedidos-reposicion/${id}/liberar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: items.map((it) => ({ linea_id: it.lineaId, cantidad: it.cantidad })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'Error al liberar stock reservado');
    const json = await res.json();
    return mapApiToPedidoReposicionDetalle(json.data);
  },

  enviarRemito: async (
    id: string,
    items: CantidadLineaInput[]
  ): Promise<PedidoReposicionDetalle> => {
    const res = await apiFetch(`/api/pedidos-reposicion/${id}/enviar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: items.map((it) => ({ linea_id: it.lineaId, cantidad: it.cantidad })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'Error al emitir el remito de envío');
    const json = await res.json();
    return mapApiToPedidoReposicionDetalle(json.data);
  },

  confirmarRecepcion: async (
    id: string,
    items: CantidadLineaInput[],
    contexto?: ContextoActivoReposicion
  ): Promise<PedidoReposicionDetalle> => {
    const res = await apiFetch(`/api/pedidos-reposicion/${id}/recibir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(contexto
          ? { modo: contexto.modo, contexto_sucursal_id: contexto.contextoSucursalId }
          : {}),
        items: items.map((it) => ({ linea_id: it.lineaId, cantidad: it.cantidad })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'Error al confirmar la recepción');
    const json = await res.json();
    return mapApiToPedidoReposicionDetalle(json.data);
  },
};
