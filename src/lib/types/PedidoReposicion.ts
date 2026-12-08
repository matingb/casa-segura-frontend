import type { EtapaTraslado } from './Operacion';

export type NivelUrgencia = 'critica' | 'alta' | 'media' | 'baja';

/**
 * Estado interno privado de Sucursal Central (Compras).
 * Jamás se envía ni se renderiza en vistas de Punto de Venta (PDV).
 */
export type EstadoComprasLinea =
  | 'pendiente'
  | 'procesado_stock'
  | 'procesado_compra'
  | 'procesado_parcial';

export type BucketEtapaPedido =
  | 'sin_stock'
  | 'asignado_sin_enviar'
  | 'enviado'
  | 'recibido';

export type EstadoLogisticoPedido =
  | BucketEtapaPedido
  | 'en_revision'
  | 'parcial'
  | 'cancelado';

export type OrdenReposicion = 'fecha' | 'prioridad';
export type ModoContextoReposicion = 'central' | 'pdv';

export interface DesgloseBucketsPedido {
  sinStock: number;
  sinEnviar: number;
  enviado: number;
  recibido: number;
}

export interface ResumenCantidadesPedido {
  solicitado: number;
  asignado: number;
  enviado: number;
  recibido: number;
  sinStock: number;
  listoParaEnviar: number;
  enTransito: number;
  /** Exclusivo Central */
  enCompra?: number;
}

export interface PedidoReposicionItem {
  id: string;
  productoSucursalId: string;
  productoId: string;
  productoCodigo: string;
  productoNombre: string;
  productoMarca?: string;
  productoModelo?: string;
  productoPresentacion?: string;
  cantidad: number;
  cantidadAsignada: number;
  cantidadEnviada: number;
  cantidadRecibida: number;
  cantidadPendiente?: number;
  desgloseEstados: DesgloseBucketsPedido;
  cantidadDisponible?: number;
  costoReposicionArs?: number | null;
  /** Exclusivos Central (undefined en modo PDV) */
  cantidadEnCompra?: number;
  pendienteCompras?: number;
  estadoCompras?: EstadoComprasLinea;
  procesadoComprasAt?: string | null;
  notaCompras?: string | null;
  cantidadComprada?: number;
  cantidadTrasladada?: number;
}

export interface PedidoReposicionCompraVinculada {
  id: string;
  numero?: string;
  fecha: string;
  estadoFinanciero?: string;
  estadoStock?: 'PENDIENTE' | 'PARCIAL' | 'COMPLETO';
  cancelledAt?: string;
  totalArs?: number;
  numeroRemito?: string;
  numeroFactura?: string;
  proveedorNombre: string;
}

export interface RemitoReposicionLinea {
  id: string;
  pedidoReposicionDetalleId: string;
  productoId: string;
  productoCodigo: string;
  productoNombre: string;
  cantidadEnviada: number;
  cantidadRecibida: number;
}

export interface RemitoReposicion {
  id: string;
  numeroRemito: string;
  trasladoOperacionId: string;
  fecha: string;
  enviadoPorNombre?: string;
  etapa?: EtapaTraslado;
  lineas: RemitoReposicionLinea[];
}

export interface PedidoReposicion {
  id: string;
  numero: string;
  tenantId: string;
  sucursalId: string;
  productoSucursalId: string;
  usuarioId: string;
  proveedorId?: string;
  cantidad: number;
  urgencia: NivelUrgencia;
  notas?: string;
  enRevision: boolean;
  enRevisionAt?: string;
  asignadoAt?: string;
  enviadoAt?: string;
  recibidoAt?: string;
  estado: string;
  estadosCoincidentes: EstadoLogisticoPedido[];
  desgloseEstados: DesgloseBucketsPedido;
  editablePorPdv: boolean;
  resumenCantidades: ResumenCantidadesPedido;
  fecha: string;

  productoNombre: string;
  productoCodigo: string;
  sucursalNombre: string;
  usuarioNombre: string;
  proveedorNombre?: string;
  comprasCount?: number;
  items?: PedidoReposicionItem[];
}

export interface PedidoReposicionDetalle extends PedidoReposicion {
  items: PedidoReposicionItem[];
  compras: PedidoReposicionCompraVinculada[];
  remitos: RemitoReposicion[];
  traslados?: Array<{
    id: string;
    numero: string;
    etapa: EtapaTraslado;
    origen: string;
    cancelado: boolean;
  }>;
}

export interface ContextoUsuarioReposicion {
  tieneAccesoCentral: boolean;
  centralSucursal: { id: string; nombre: string } | null;
  pdvsAsignados: Array<{ id: string; nombre: string }>;
  sucursalesDisponibles: Array<{ id: string; nombre: string }>;
}

export interface ContextoActivoReposicion {
  modo: ModoContextoReposicion;
  contextoSucursalId?: string;
}

export interface LineaPendienteComprasRef {
  lineaId: string;
  pedidoId: string;
  pedidoNumero: string;
  sucursalId: string;
  sucursalNombre: string;
  fecha: string;
  urgencia: NivelUrgencia;
  cantidadSolicitada: number;
  cantidadYaCubierta: number;
  cantidadPendiente: number;
}

export interface DemandaProductoCompras {
  productoId: string;
  productoCodigo: string;
  productoNombre: string;
  productoMarca?: string;
  productoModelo?: string;
  productoPresentacion?: string;
  costoReposicionArs: number | null;
  costoReposicionUsd: number | null;
  monedaCosto: string;
  stockCentralDisponible: number;
  stockCentralReservado: number;
  totalSolicitado: number;
  faltante: number;
  cantidadPedidos: number;
  fechaMasAntigua: string;
  urgenciaMaxima: NivelUrgencia;
  lineas: LineaPendienteComprasRef[];
}

export interface PedidoReposicionCrearInput {
  sucursalId: string;
  proveedorId?: string;
  urgencia?: NivelUrgencia;
  notas?: string;
  items: Array<{
    productoSucursalId: string;
    cantidad: number;
  }>;
}

export interface PedidoReposicionActualizarInput {
  urgencia?: NivelUrgencia;
  notas?: string;
  items: Array<{
    productoSucursalId: string;
    cantidad: number;
  }>;
}

export interface LoteTrasladoRequest {
  productos: Array<{
    productoId: string;
    asignaciones: Array<{
      lineaId: string;
      cantidad: number;
    }>;
  }>;
}

export interface LoteCompraRequest {
  proveedorId: string;
  numeroRemito?: string;
  numeroFactura?: string;
  productos: Array<{
    productoId: string;
    cantidadComprar: number;
    costoUnitArs?: number | null;
    asignaciones: Array<{
      lineaId: string;
      cantidad: number;
    }>;
  }>;
}

export interface LoteCompraResultado {
  compraOperacionId: string;
  compraNumero: string;
  productosComprados: number;
  unidadesCompradas: number;
  unidadesAsignadas: number;
  excedenteStock: number;
  pedidosActualizados: number;
}

export interface CantidadLineaInput {
  lineaId: string;
  cantidad: number;
}
