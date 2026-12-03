import type { EstadoStock, EtapaTraslado } from '../../../../lib/types/Operacion';

export function etiquetaStock(tipo: string, estado?: EstadoStock, etapa?: EtapaTraslado) {
  if (etapa === 'PENDIENTE_DESPACHO') return 'Pendiente de despacho';
  if (etapa === 'EN_TRANSITO') return 'En tránsito';
  if (etapa === 'RECIBIDO') return 'Recibido';
  if (tipo === 'Compra') {
    if (estado === 'PENDIENTE') return 'Sin recibir';
    if (estado === 'PARCIAL') return 'Recepción parcial';
    if (estado === 'COMPLETO') return 'Recibida';
  }
  if (tipo === 'Venta') {
    if (estado === 'PENDIENTE') return 'Sin entregar';
    if (estado === 'PARCIAL') return 'Entrega parcial';
    if (estado === 'COMPLETO') return 'Entregada';
  }
  return '—';
}
