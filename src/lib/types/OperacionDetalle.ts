export interface OperacionItem {
  id: string;
  productoId: string;
  productoSucursalId?: string;
  productoCodigo: string;
  productoNombre: string;
  productoMarca?: string;
  productoModelo?: string;
  productoImagenUrl?: string;
  cantidad: number;
  cantidadImpactadaStock?: number;
  cantidadPendienteStock?: number;
  ultimaModificacionStock?: string;
  precioUnitario: number;
  costoUnitario?: number;
  alicuotaIva: number;
  iva: number;
  subtotal: number;
}

export interface OperacionCuentaDistribucion {
  id: string;
  cuentaFinancieraId: string;
  cuentaNombre: string;
  porcentaje: number;
  porcentajeExtra?: number;
  monto: number;
  montoUsd?: number;
  fechaEfectiva?: string;
  observacion?: string;
}

export interface CompraRecepcion {
  id: string;
  fecha: string;
  cantidad: number;
  sucursalNombre: string;
  productoNombre: string;
  usuarioNombre?: string;
  historica: boolean;
}

export interface DocumentoOperacion {
  id: string;
  numero: string;
  clase: 'RECEPCION' | 'ENTREGA' | 'DESPACHO' | 'INGRESO_TRASLADO' | 'PAGO' | 'COBRO' | 'AJUSTE_STOCK';
  fecha: string;
  lineas: Array<{ nombre: string; cantidad?: number; monto?: number; motivo?: string; fecha?: string }>;
  usuario_nombre?: string;
  sucursal_nombre?: string;
}

export interface OperacionDetalle {
  numero?: string;
  esPresupuesto?: boolean;
  operacionConvertidaId?: string;
  revision?: number;
  documentos?: DocumentoOperacion[];
  acciones?: { editar: boolean; cancelar: boolean; convertir: boolean; despachar: boolean; recibir: boolean; registrar_pago?: boolean; registrar_stock?: boolean; ajustar?: boolean };
  trasladoEtapa?: EtapaTraslado;
  sucursalDestinoId?: string;
  pedidoReposicionId?: string;
  proveedorId?: string;
  presupuestoOrigenId?: string;
  presupuestoOrigenNumero?: string;
  operacionRelacionadaId?: string;
  operacionRelacionadaNumero?: string;
  numeroComprobante?: string;
  id: string;
  fecha: string;
  cancelledAt?: string;
  movimientosRegistrados?: boolean;
  recepciones?: CompraRecepcion[];
  tipoId: string;
  tipoNombre: string;
  usuarioNombre: string;
  usuarioEmail?: string;
  sucursalId: string;
  sucursalNombre: string;
  total: number;
  montoPagado?: number;
  saldoPendiente?: number;
  estadoFinanciero?: EstadoFinanciero;
  estadoStock?: EstadoStock;
  subtotal?: number;
  descuento?: number;
  otrosImpuestos?: number;
  numeroFactura?: string;
  numeroRemito?: string;
  proveedorNombre?: string;
  clienteId?: string;
  clienteNombre?: string;
  clienteRazonSocial?: string;
  sucursalDestinoNombre?: string;
  costoFlete?: number;
  fletePendiente?: Array<{ cuenta_financiera_id: string; base_ars: number }>;
  movimientoTipo?: string;
  movimientoDescripcion?: string;
  items: OperacionItem[];
  cuentas: OperacionCuentaDistribucion[];
}
import type { EstadoFinanciero, EstadoStock, EtapaTraslado } from './Operacion';
