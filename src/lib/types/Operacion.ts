export type EstadoFinanciero = 'PENDIENTE' | 'PARCIAL' | 'SALDADA' | 'SOBREPAGADA';
export type EstadoStock = 'PENDIENTE' | 'PARCIAL' | 'COMPLETO';

export type EtapaTraslado = 'PENDIENTE_DESPACHO' | 'EN_TRANSITO' | 'RECIBIDO';

export interface Operacion {
  id: string;
  numero?: string;
  esPresupuesto?: boolean;
  operacionConvertidaId?: string;
  trasladoEtapa?: EtapaTraslado;
  sucursalId?: string;
  tipoId: string;
  tipoNombre: string;
  usuarioNombre: string;
  sucursalNombre: string;
  monto: number;
  descripcion: string;
  fecha: string;
  estadoFinanciero?: EstadoFinanciero;
  estadoStock?: EstadoStock;
  cancelledAt?: string;
}
