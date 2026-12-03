import { Operacion } from '../types/Operacion';
import { OperacionDetalle } from '../types/OperacionDetalle';
import { OperacionCrearInput, OperacionItemInput, OperacionCuentaInput } from '../types/OperacionCrear';
import { apiFetch } from '../apiFetch';
import { errorCatalogo } from './cotizacion.client';

function mapItemInputToApi(item: OperacionItemInput, esCompra = false) {
  return {
    ...(esCompra ? { producto_id: item.productoId } : {
      producto_sucursal_id: item.productoSucursalId,
      cantidad_impactada_stock: item.cantidadImpactadaStock ?? item.cantidad,
    }),
    cantidad: item.cantidad,
    precio_unit_ars: item.precioUnitArs ?? null,
    precio_unit_usd: item.precioUnitUsd ?? null,
    costo_unit_ars: item.costoUnitArs ?? null,
    costo_unit_usd: item.costoUnitUsd ?? null,
    alicuota_iva: item.alicuotaIva ?? null,
    iva_ars: item.ivaArs ?? null,
    iva_usd: item.ivaUsd ?? null,
  };
}

function mapCuentaInputToApi(cuenta: OperacionCuentaInput) {
  return {
    cuenta_financiera_id: cuenta.cuentaFinancieraId,
    porcentaje_venta: cuenta.porcentajeVenta ?? null,
    // porcentaje_extra lo resuelve el backend desde la cuenta financiera.
    monto_ars: cuenta.montoArs ?? null,
    monto_usd: cuenta.montoUsd ?? null,
  };
}

export function mapOperacionCrearInputToApiBody(input: OperacionCrearInput): Record<string, unknown> {
  const base = {
    tipo: input.tipo,
    ...(input.esPresupuesto ? { es_presupuesto: true } : {}),
    ...(input.tipo === 'compra' ? {} : { sucursal_id: input.sucursalId }),
    ...(input.tipo === 'venta' ? { cotizacion_version_catalogo: input.cotizacionVersionCatalogo } : {}),
    fecha: input.fecha,
    ...(input.operacionRelacionadaId ? { operacion_relacionada_id: input.operacionRelacionadaId } : {}),
    registrar_finanzas_ahora:
      input.tipo === 'compra' || input.tipo === 'venta'
        ? input.registrarFinanzasAhora ?? true
        : undefined,
    modo_reparto: input.modoReparto ?? 'monto',
    cuentas: input.cuentas.map(mapCuentaInputToApi),
  };

  switch (input.tipo) {
    case 'compra':
      return {
        ...base,
        items: input.items.map((item) => mapItemInputToApi(item, true)),
        ...(input.recepciones?.length ? {
          recepciones: input.recepciones.map((recepcion) => ({
            sucursal_id: recepcion.sucursalId,
            pedido_reposicion_id: recepcion.pedidoReposicionId,
            items: recepcion.items.map(({ indiceItem, cantidad }) => ({ indice_item: indiceItem, cantidad })),
          })),
        } : {}),
        compra: {
          proveedor_id: input.compra.proveedorId,
          numero_remito: input.compra.numeroRemito ?? null,
          numero_factura: input.compra.numeroFactura ?? null,
          subtotal_ars: input.compra.subtotalArs ?? null,
          subtotal_usd: input.compra.subtotalUsd ?? null,
          otros_impuestos_ars: input.compra.otrosImpuestosArs ?? null,
          otros_impuestos_usd: input.compra.otrosImpuestosUsd ?? null,
          total_ars: input.compra.totalArs ?? null,
          total_usd: input.compra.totalUsd ?? null,
        },
      };
    case 'venta':
      return {
        ...base,
        items: input.items.map((item) => mapItemInputToApi(item)),
        venta: {
          cliente_id: input.venta.clienteId ?? null,
          numero_comprobante: input.venta.numeroComprobante ?? null,
          subtotal_ars: input.venta.subtotalArs ?? null,
          subtotal_usd: input.venta.subtotalUsd ?? null,
          descuento_ars: input.venta.descuentoArs ?? null,
          descuento_usd: input.venta.descuentoUsd ?? null,
          total_ars: input.venta.totalArs ?? null,
          total_usd: input.venta.totalUsd ?? null,
        },
      };
    case 'traslado':
      return {
        ...base,
        items: input.items.map((item) => mapItemInputToApi(item)),
        traslado: {
          sucursal_destino_id: input.traslado.sucursalDestinoId,
          costo_flete_ars: input.traslado.costoFleteArs ?? null,
          pedido_reposicion_id: input.traslado.pedidoReposicionId,
        },
      };
    case 'movimiento':
    case 'ajuste':
      return {
        ...base,
        ...(input.items?.length ? { items: input.items.map((item) => mapItemInputToApi(item)) } : {}),
        movimiento: {
          tipo: input.movimiento.tipo,
          descripcion: input.movimiento.descripcion ?? null,
          monto_ars: input.movimiento.montoArs,
          monto_usd: input.movimiento.montoUsd ?? null,
        },
      };
  }
}

export function mapApiOperacionToOperacion(apiData: any): Operacion {
  return {
    id: apiData.id,
    numero: apiData.numero ?? undefined,
    esPresupuesto: apiData.es_presupuesto === true,
    operacionConvertidaId: apiData.operacion_convertida_id ?? undefined,
    trasladoEtapa: apiData.traslado_etapa ?? undefined,
    sucursalId: apiData.sucursal_id ?? '',
    tipoId: apiData.tipo_id ?? '',
    tipoNombre: apiData.tipo_nombre ?? '',
    usuarioNombre: apiData.usuario_nombre ?? '',
    sucursalNombre: apiData.sucursal_nombre ?? '',
    monto: apiData.monto ? Number(apiData.monto) : 0,
    descripcion: apiData.descripcion ?? '',
    fecha: apiData.fecha ?? '',
    estadoFinanciero: apiData.estado_financiero ?? undefined,
    estadoStock: apiData.estado_stock ?? undefined,
    cancelledAt: apiData.cancelled_at ?? undefined,
  };
}

export function mapApiOperacionDetalleToOperacionDetalle(raw: any): OperacionDetalle {
  const total = raw.venta_total_ars !== null && raw.venta_total_ars !== undefined
    ? Number(raw.venta_total_ars)
    : raw.compra_total_ars !== null && raw.compra_total_ars !== undefined
    ? Number(raw.compra_total_ars)
    : raw.movimiento_monto_ars !== null && raw.movimiento_monto_ars !== undefined
    ? Number(raw.movimiento_monto_ars)
    : raw.monto ? Number(raw.monto) : 0;

  const items = Array.isArray(raw.items)
    ? raw.items.map((it: any) => {
        const precioUnitario = it.precio_unit_ars !== null && it.precio_unit_ars !== undefined 
          ? Number(it.precio_unit_ars) 
          : Number(it.costo_unit_ars ?? 0);
        const cantidad = Number(it.cantidad ?? 0);
        const cantidadImpactadaStock = it.cantidad_impactada_stock !== undefined
          ? Number(it.cantidad_impactada_stock)
          : undefined;
        return {
          id: it.id,
          productoId: it.producto_id,
          productoSucursalId: it.producto_sucursal_id ?? undefined,
          productoCodigo: it.producto_codigo ?? '',
          productoNombre: it.producto_nombre ?? '',
          productoMarca: it.producto_marca ?? '',
          productoModelo: it.producto_modelo ?? '',
          productoImagenUrl: it.producto_imagen_url ?? '',
          cantidad,
          cantidadImpactadaStock,
          cantidadPendienteStock: cantidadImpactadaStock !== undefined
            ? Math.max(0, cantidad - cantidadImpactadaStock)
            : undefined,
          ultimaModificacionStock: it.ultima_modificacion_stock_at ?? undefined,
          precioUnitario,
          costoUnitario: it.costo_unit_ars !== null && it.costo_unit_ars !== undefined ? Number(it.costo_unit_ars) : undefined,
          alicuotaIva: Number(it.alicuota_iva ?? 0),
          iva: Number(it.iva_ars ?? 0),
          subtotal: cantidad * precioUnitario,
        };
      })
    : [];

  const cuentas = Array.isArray(raw.cuentas)
    ? raw.cuentas.map((c: any) => ({
        id: c.id,
        cuentaFinancieraId: c.cuenta_financiera_id,
        cuentaNombre: c.cuenta_nombre ?? '',
        porcentaje: Number(c.porcentaje_venta ?? 0),
        porcentajeExtra: c.porcentaje_extra !== null && c.porcentaje_extra !== undefined ? Number(c.porcentaje_extra) : undefined,
        monto: Number(c.monto_ars ?? 0),
        montoUsd: c.monto_usd !== null && c.monto_usd !== undefined ? Number(c.monto_usd) : undefined,
        fechaEfectiva: c.fecha_efectiva ?? undefined,
        observacion: c.observacion ?? undefined,
      }))
    : [];

  return {
    id: raw.id,
    numero: raw.numero ?? undefined,
    esPresupuesto: raw.es_presupuesto === true,
    operacionConvertidaId: raw.operacion_convertida_id ?? undefined,
    revision: raw.revision,
    acciones: raw.acciones,
    documentos: raw.documentos,
    trasladoEtapa: raw.traslado_etapa ?? undefined,
    sucursalDestinoId: raw.sucursal_destino_id ?? undefined,
    pedidoReposicionId: raw.pedido_reposicion_id ?? undefined,
    proveedorId: raw.proveedor_id ?? undefined,
    presupuestoOrigenId: raw.presupuesto_origen_id ?? undefined,
    presupuestoOrigenNumero: raw.presupuesto_origen_numero ?? undefined,
    operacionRelacionadaId: raw.operacion_relacionada_id ?? undefined,
    operacionRelacionadaNumero: raw.operacion_relacionada_numero ?? undefined,
    numeroComprobante: raw.venta_numero_comprobante ?? undefined,
    fecha: raw.fecha ?? '',
    cancelledAt: raw.cancelled_at ?? undefined,
    movimientosRegistrados: raw.movimientos_registrados === true,
    recepciones: Array.isArray(raw.recepciones) ? raw.recepciones.map((recepcion: {
      id: string; fecha: string; cantidad: number; sucursal_nombre: string;
      producto_nombre: string; usuario_nombre?: string; historica: boolean;
    }) => ({
      id: recepcion.id,
      fecha: recepcion.fecha,
      cantidad: Number(recepcion.cantidad),
      sucursalNombre: recepcion.sucursal_nombre,
      productoNombre: recepcion.producto_nombre,
      usuarioNombre: recepcion.usuario_nombre ?? undefined,
      historica: recepcion.historica === true,
    })) : [],
    tipoId: raw.tipo_id ?? '',
    tipoNombre: raw.tipo_nombre ?? '',
    usuarioNombre: raw.usuario_nombre ?? '',
    usuarioEmail: raw.usuario_email ?? '',
    sucursalId: raw.sucursal_id ?? '',
    sucursalNombre: raw.sucursal_nombre ?? '',
    total,
    montoPagado: raw.monto_pagado_ars !== undefined ? Number(raw.monto_pagado_ars) : cuentas.reduce((sum: number, cuenta: { monto: number }) => sum + cuenta.monto, 0),
    saldoPendiente: Math.max(0, total - (raw.monto_pagado_ars !== undefined ? Number(raw.monto_pagado_ars) : cuentas.reduce((sum: number, cuenta: { monto: number }) => sum + cuenta.monto, 0))),
    estadoFinanciero: raw.estado_financiero ?? undefined,
    estadoStock: raw.estado_stock ?? undefined,
    subtotal: raw.venta_subtotal_ars ? Number(raw.venta_subtotal_ars) : (raw.compra_subtotal_ars ? Number(raw.compra_subtotal_ars) : undefined),
    descuento: raw.venta_descuento_ars ? Number(raw.venta_descuento_ars) : undefined,
    otrosImpuestos: raw.compra_otros_impuestos_ars ? Number(raw.compra_otros_impuestos_ars) : undefined,
    numeroFactura: raw.compra_numero_factura ?? undefined,
    numeroRemito: raw.compra_numero_remito ?? undefined,
    proveedorNombre: raw.proveedor_nombre ?? undefined,
    clienteId: raw.cliente_id ?? undefined,
    clienteNombre: raw.cliente_nombre ?? undefined,
    clienteRazonSocial: raw.cliente_razon_social ?? undefined,
    sucursalDestinoNombre: raw.sucursal_destino_nombre ?? undefined,
    fletePendiente: raw.flete_pendiente,
    costoFlete: raw.traslado_costo_flete_ars ? Number(raw.traslado_costo_flete_ars) : undefined,
    movimientoTipo: raw.movimiento_tipo ?? undefined,
    movimientoDescripcion: raw.movimiento_descripcion ?? undefined,
    items,
    cuentas,
  };
}

export const operacionesClient = {
  obtenerTodas: async (params?: {
    sucursalId?: string;
    tipoId?: string;
  }): Promise<Operacion[]> => {
    const searchParams = new URLSearchParams();
    if (params?.sucursalId) searchParams.set('sucursalId', params.sucursalId);
    if (params?.tipoId) searchParams.set('tipoId', params.tipoId);
    const queryString = searchParams.toString() ? `?${searchParams.toString()}` : '';

    const res = await apiFetch(`/api/operaciones${queryString}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar operaciones');

    const json = await res.json();
    if (json.status === 'success' && Array.isArray(json.data)) {
      return json.data.map(mapApiOperacionToOperacion);
    }
    return [];
  },

  obtenerPorId: async (id: string): Promise<OperacionDetalle | null> => {
    const res = await apiFetch(`/api/operaciones/${id}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar la operación');

    const json = await res.json();
    if (json.status === 'success' && json.data) {
      return mapApiOperacionDetalleToOperacionDetalle(json.data);
    }
    return null;
  },

  obtenerPaginado: async (params: {
    limit: number;
    offset: number;
    sucursalId?: string;
    tipoId?: string;
  }): Promise<{ data: Operacion[]; hasMore: boolean }> => {
    const searchParams = new URLSearchParams();
    searchParams.set('limit', String(params.limit));
    searchParams.set('offset', String(params.offset));
    if (params.sucursalId) searchParams.set('sucursalId', params.sucursalId);
    if (params.tipoId) searchParams.set('tipoId', params.tipoId);

    const res = await apiFetch(`/api/operaciones?${searchParams}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar operaciones');

    const json = await res.json();
    return {
      data: Array.isArray(json.data) ? json.data.map(mapApiOperacionToOperacion) : [],
      hasMore: json.page?.hasMore ?? false,
    };
  },

  obtenerPaginadoConTotal: async (params: {
    page: number;
    limit: number;
    sucursalId?: string;
    tipoId?: string;
    sort?: { sortBy: string; sortDir: 'asc' | 'desc' }[];
    filtros?: Record<string, string>;
  }): Promise<{ data: Operacion[]; page: number; totalPages: number; total: number }> => {
    const searchParams = new URLSearchParams();
    searchParams.set('page', String(params.page));
    searchParams.set('limit', String(params.limit));
    if (params.sucursalId) searchParams.set('sucursalId', params.sucursalId);
    if (params.tipoId) searchParams.set('tipoId', params.tipoId);
    if (params.sort && params.sort.length > 0) {
      searchParams.set('sortBy', params.sort.map((c) => c.sortBy).join(','));
      searchParams.set('sortDir', params.sort.map((c) => c.sortDir).join(','));
    }
    if (params.filtros) {
      for (const [key, value] of Object.entries(params.filtros)) {
        if (value) searchParams.set(`filtro_${key}`, value);
      }
    }

    const res = await apiFetch(`/api/operaciones?${searchParams}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar operaciones');

    const json = await res.json();
    return {
      data: Array.isArray(json.data) ? json.data.map(mapApiOperacionToOperacion) : [],
      page: json.page?.page ?? 1,
      totalPages: json.page?.totalPages ?? 1,
      total: json.page?.total ?? 0,
    };
  },

  obtenerValoresUnicos: async (campo: string): Promise<string[]> => {
    const res = await apiFetch(`/api/operaciones/valores-unicos?campo=${encodeURIComponent(campo)}`);
    if (!res.ok) return errorCatalogo(res, 'Error al cargar valores únicos');
    const json = await res.json();
    return Array.isArray(json.data) ? json.data : [];
  },

  crear: async (input: OperacionCrearInput): Promise<OperacionDetalle> => {
    const res = await apiFetch('/api/operaciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mapOperacionCrearInputToApiBody(input)),
    });
    if (!res.ok) {
      return errorCatalogo(res, 'Error al crear la operación');
    }
    const json = await res.json();
    return mapApiOperacionDetalleToOperacionDetalle(json.data);
  },

  guardarCambios: async (id: string, revision: number, input: OperacionCrearInput, convertir: boolean): Promise<OperacionDetalle> => {
    const res = await apiFetch(`/api/operaciones/${id}${convertir ? '/convertir' : ''}`, {
      method: convertir ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...mapOperacionCrearInputToApiBody(input), revision }),
    });
    if (!res.ok) return errorCatalogo(res, 'No se pudo guardar la operación');
    return mapApiOperacionDetalleToOperacionDetalle((await res.json()).data);
  },

  destinosTraslado: async (): Promise<Array<{ id: string; nombre: string }>> => {
    const res = await apiFetch('/api/operaciones/destinos-traslado');
    if (!res.ok) return errorCatalogo(res, 'No se pudieron cargar los destinos');
    return (await res.json()).data;
  },

  confirmarTraslado: async (id: string, accion: 'despachar' | 'recibir'): Promise<void> => {
    const res = await apiFetch(`/api/operaciones/${id}/traslado/${accion}`, { method: 'POST' });
    if (!res.ok) return errorCatalogo(res, 'No se pudo confirmar el traslado');
  },

  cancelar: async (id: string): Promise<OperacionDetalle> => {
    const res = await apiFetch(`/api/operaciones/${id}/cancelar`, { method: 'POST' });
    if (!res.ok) return errorCatalogo(res, 'No se pudo cancelar la operación');
    const json = await res.json();
    return mapApiOperacionDetalleToOperacionDetalle(json.data);
  },

  registrarPago: async (
    id: string,
    input: {
      cuentas: Array<{
        cuentaFinancieraId: string;
        montoArs: number;
        fechaEfectiva?: string;
        observacion?: string;
      }>;
    }
  ): Promise<OperacionDetalle> => {
    const res = await apiFetch(`/api/operaciones/${id}/pagos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cuentas: input.cuentas.map((cuenta) => ({
          cuenta_financiera_id: cuenta.cuentaFinancieraId,
          monto_ars: cuenta.montoArs,
          fecha_efectiva: cuenta.fechaEfectiva ?? undefined,
          observacion: cuenta.observacion?.trim() || undefined,
        })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'No se pudo registrar el pago/cobro.');
    const json = await res.json();
    return mapApiOperacionDetalleToOperacionDetalle(json.data);
  },

  registrarImpactoStock: async (
    id: string,
    input: { solicitudId?: string; sucursalId?: string; pedidoReposicionId?: string; items: Array<{ operacionDetalleId: string; cantidad: number }> }
  ): Promise<OperacionDetalle> => {
    const res = await apiFetch(`/api/operaciones/${id}/impactos-stock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        solicitud_id: input.solicitudId,
        sucursal_id: input.sucursalId,
        pedido_reposicion_id: input.pedidoReposicionId,
        items: input.items.map((item) => ({
          operacion_detalle_id: item.operacionDetalleId,
          cantidad: item.cantidad,
        })),
      }),
    });
    if (!res.ok) return errorCatalogo(res, 'No se pudo registrar el impacto de stock.');
    const json = await res.json();
    return mapApiOperacionDetalleToOperacionDetalle(json.data);
  },


};

