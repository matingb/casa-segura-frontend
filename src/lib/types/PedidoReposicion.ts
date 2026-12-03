export interface PedidoReposicionItem {
  id: string;
  productoSucursalId: string;
  productoId: string;
  productoCodigo: string;
  productoNombre: string;
  productoMarca?: string;
  productoModelo?: string;
  cantidad: number;
  cantidadComprada?: number;
  cantidadTrasladada?: number;
  cantidadPendiente?: number;
  cantidadDisponible?: number;
  costoReposicionArs?: number | null;
}

export interface PedidoReposicionCompraVinculada {
  id: string;
  fecha: string;
  estadoFinanciero?: string;
  cancelledAt?: string;
  totalArs?: number;
  numeroRemito?: string;
  numeroFactura?: string;
  proveedorNombre: string;
}

export interface PedidoReposicion {
  id: string;
  tenantId: string;
  sucursalId: string;
  productoSucursalId: string;
  usuarioId: string;
  proveedorId?: string;
  cantidad: number;
  estado: string;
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
  traslados?: Array<{ id: string; numero: string; etapa: import('./Operacion').EtapaTraslado; origen: string; cancelado: boolean }>;
}

export interface PedidoReposicionCrearInput {
  sucursalId: string;
  proveedorId?: string;
  items: Array<{
    productoSucursalId: string;
    cantidad: number;
  }>;
}
