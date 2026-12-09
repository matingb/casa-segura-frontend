import type {
  BucketEtapaPedido,
  ContextoActivoReposicion,
  ContextoUsuarioReposicion,
  DemandaProductoCompras,
  DesgloseBucketsPedido,
  EstadoComprasLinea,
  EstadoLogisticoPedido,
  LineaPendienteComprasRef,
  NivelUrgencia,
  OrdenReposicion,
  PedidoReposicion,
  PedidoReposicionItem,
} from '../../../../lib/types/PedidoReposicion';

export const STORAGE_CONTEXTO_REPOSICION = 'casasegura:reposicion-contexto';

export function resolverContextoActivoValido(
  contextoUsuario: ContextoUsuarioReposicion,
  preferido?: ContextoActivoReposicion | null
): ContextoActivoReposicion {
  const pdvIds = new Set(contextoUsuario.pdvsAsignados.map((p) => p.id));

  if (preferido) {
    if (preferido.modo === 'central' && contextoUsuario.tieneAccesoCentral) {
      return { modo: 'central' };
    }
    if (
      preferido.modo === 'pdv' &&
      preferido.contextoSucursalId &&
      pdvIds.has(preferido.contextoSucursalId)
    ) {
      return { modo: 'pdv', contextoSucursalId: preferido.contextoSucursalId };
    }
  }

  if (contextoUsuario.tieneAccesoCentral) {
    return { modo: 'central' };
  }

  return {
    modo: 'pdv',
    contextoSucursalId: contextoUsuario.pdvsAsignados[0]?.id,
  };
}

export function leerContextoReposicionSesion(): ContextoActivoReposicion | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_CONTEXTO_REPOSICION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.modo === 'central' || parsed.modo === 'pdv')) {
      return {
        modo: parsed.modo,
        ...(typeof parsed.contextoSucursalId === 'string' && parsed.contextoSucursalId
          ? { contextoSucursalId: parsed.contextoSucursalId }
          : {}),
      };
    }
  } catch {
    // Ignorar errores de sessionStorage
  }
  return null;
}

export function guardarContextoReposicionSesion(contexto: ContextoActivoReposicion): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_CONTEXTO_REPOSICION, JSON.stringify(contexto));
  } catch {
    // Ignorar errores de sessionStorage
  }
}

export const PESO_URGENCIA: Record<NivelUrgencia, number> = {
  critica: 4,
  alta: 3,
  media: 2,
  baja: 1,
};

export const ETIQUETA_URGENCIA: Record<NivelUrgencia, string> = {
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};

export const ETIQUETA_ESTADO_COMPRAS: Record<EstadoComprasLinea, string> = {
  pendiente: 'Pendiente',
  procesado_stock: 'Cubierto con stock',
  procesado_compra: 'Comprado',
  procesado_parcial: 'Parcial',
};

export const ETIQUETA_ESTADO_LOGISTICO: Record<EstadoLogisticoPedido, string> = {
  sin_stock: 'Sin stock',
  en_revision: 'En Revisión',
  asignado_sin_enviar: 'Sin enviar',
  parcial: 'Parcial',
  enviado: 'Enviado',
  recibido: 'Recibido',
  cancelado: 'Cancelado',
};

export const ETIQUETA_BUCKET_COMPACTA: Record<BucketEtapaPedido, string> = {
  sin_stock: 'sin stock',
  asignado_sin_enviar: 'sin enviar',
  enviado: 'env.',
  recibido: 'recib.',
};

export const ORDEN_BUCKETS_BOARD: BucketEtapaPedido[] = [
  'sin_stock',
  'asignado_sin_enviar',
  'enviado',
  'recibido',
];

export const ESTADOS_FILTRO_PEDIDO: EstadoLogisticoPedido[] = [
  'sin_stock',
  'en_revision',
  'asignado_sin_enviar',
  'parcial',
  'enviado',
  'recibido',
];

export const ESTADOS_FILTRO_POR_DEFECTO: EstadoLogisticoPedido[] = ESTADOS_FILTRO_PEDIDO.filter(
  (estado) => estado !== 'recibido'
);

export function obtenerBucketsActivosPedido(
  pedido: Pick<PedidoReposicion, 'desgloseEstados'>
): Array<{ bucket: BucketEtapaPedido; cantidad: number }> {
  const b = pedido.desgloseEstados;
  const activos: Array<{ bucket: BucketEtapaPedido; cantidad: number }> = [];
  if (b.sinStock > 0) activos.push({ bucket: 'sin_stock', cantidad: b.sinStock });
  if (b.sinEnviar > 0) activos.push({ bucket: 'asignado_sin_enviar', cantidad: b.sinEnviar });
  if (b.enviado > 0) activos.push({ bucket: 'enviado', cantidad: b.enviado });
  if (b.recibido > 0) activos.push({ bucket: 'recibido', cantidad: b.recibido });
  return activos;
}

export function obtenerCantidadLineaEnBucket(
  linea: Pick<PedidoReposicionItem, 'desgloseEstados'>,
  bucket: BucketEtapaPedido
): number {
  const b: DesgloseBucketsPedido = linea.desgloseEstados;
  switch (bucket) {
    case 'sin_stock':
      return b.sinStock;
    case 'asignado_sin_enviar':
      return b.sinEnviar;
    case 'enviado':
      return b.enviado;
    case 'recibido':
      return b.recibido;
  }
}

export function contarPedidosPorEstado(pedidos: PedidoReposicion[]): Record<string, number> {
  const conteos: Record<string, number> = {
    all: pedidos.length,
    sin_stock: 0,
    en_revision: 0,
    asignado_sin_enviar: 0,
    parcial: 0,
    enviado: 0,
    recibido: 0,
  };
  for (const pedido of pedidos) {
    for (const est of pedido.estadosCoincidentes) {
      if (est in conteos) {
        conteos[est] += 1;
      }
    }
  }
  return conteos;
}

export function filtrarPedidosPorEstados(
  pedidos: PedidoReposicion[],
  estadosSeleccionados: EstadoLogisticoPedido[]
): PedidoReposicion[] {
  if (estadosSeleccionados.length === 0) return pedidos;
  const permitidos = new Set(estadosSeleccionados);
  return pedidos.filter((pedido) =>
    pedido.estadosCoincidentes.some((estado) => permitidos.has(estado))
  );
}

export function ordenarPedidos(
  pedidos: PedidoReposicion[],
  orden: OrdenReposicion
): PedidoReposicion[] {
  return [...pedidos].sort((a, b) => {
    if (orden === 'prioridad') {
      const diffUrg = PESO_URGENCIA[b.urgencia] - PESO_URGENCIA[a.urgencia];
      if (diffUrg !== 0) return diffUrg;
    }
    const diffFecha = new Date(a.fecha).getTime() - new Date(b.fecha).getTime();
    if (diffFecha !== 0) return diffFecha;
    return a.numero.localeCompare(b.numero);
  });
}

/**
 * Sección de la lista según la próxima acción de quien mira: Central agrupa
 * por lo que tiene que hacer (enviar, revisar, cubrir) y el punto de venta por
 * lo que espera (recibir, revisión, preparación).
 */
export type SeccionPedido =
  | 'enviar'
  | 'revisar'
  | 'cubrir'
  | 'compra'
  | 'transito'
  | 'recibir'
  | 'pendiente'
  | 'preparacion'
  | 'recibido';

export interface DefinicionSeccion {
  clave: SeccionPedido;
  titulo: string;
  plegadaPorDefecto?: boolean;
}

export const SECCIONES_CENTRAL: DefinicionSeccion[] = [
  { clave: 'enviar', titulo: 'Listos para enviar' },
  { clave: 'revisar', titulo: 'Por revisar' },
  { clave: 'cubrir', titulo: 'Para cubrir con stock o compra' },
  { clave: 'compra', titulo: 'Esperando la compra' },
  { clave: 'transito', titulo: 'En camino al punto de venta' },
  { clave: 'recibido', titulo: 'Recibidos', plegadaPorDefecto: true },
];

export const SECCIONES_PDV: DefinicionSeccion[] = [
  { clave: 'recibir', titulo: 'Para recibir' },
  { clave: 'pendiente', titulo: 'Esperando revisión de Central' },
  { clave: 'preparacion', titulo: 'En preparación en Central' },
  { clave: 'recibido', titulo: 'Recibidos', plegadaPorDefecto: true },
];

/** Unidades que Central todavía no cubrió ni con stock ni con una compra. */
export function unidadesSinCubrir(pedido: Pick<PedidoReposicion, 'resumenCantidades'>): number {
  const rc = pedido.resumenCantidades;
  return Math.max(0, rc.sinStock - (rc.enCompra ?? 0));
}

export function seccionDelPedido(
  pedido: Pick<PedidoReposicion, 'estado' | 'enRevision' | 'editablePorPdv' | 'resumenCantidades'>,
  esCentral: boolean,
  puedeRecibir = true
): SeccionPedido {
  const rc = pedido.resumenCantidades;
  if (pedido.estado === 'recibido' || pedido.estado === 'cancelado') return 'recibido';

  if (esCentral) {
    if (rc.listoParaEnviar > 0) return 'enviar';
    if (!pedido.enRevision) return 'revisar';
    if (unidadesSinCubrir(pedido) > 0) return 'cubrir';
    if ((rc.enCompra ?? 0) > 0) return 'compra';
    if (rc.enTransito > 0) return 'transito';
    return 'recibido';
  }

  if (rc.enTransito > 0 && puedeRecibir) return 'recibir';
  if (pedido.editablePorPdv) return 'pendiente';
  return 'preparacion';
}

/** Agrupa pedidos ya ordenados en sus secciones, sin secciones vacías. */
export function agruparPedidosPorSeccion<
  T extends Pick<PedidoReposicion, 'estado' | 'enRevision' | 'editablePorPdv' | 'resumenCantidades' | 'sucursalId'>,
>(
  pedidos: T[],
  esCentral: boolean,
  puedeRecibir: (sucursalId: string) => boolean = () => true
): Array<{ seccion: DefinicionSeccion; pedidos: T[] }> {
  const definiciones = esCentral ? SECCIONES_CENTRAL : SECCIONES_PDV;
  const porClave = new Map<SeccionPedido, T[]>();
  for (const pedido of pedidos) {
    const clave = seccionDelPedido(pedido, esCentral, puedeRecibir(pedido.sucursalId));
    porClave.set(clave, [...(porClave.get(clave) ?? []), pedido]);
  }
  return definiciones
    .filter((d) => (porClave.get(d.clave)?.length ?? 0) > 0)
    .map((d) => ({ seccion: d, pedidos: porClave.get(d.clave)! }));
}

const plural = (n: number, singular: string, pluralTexto: string) =>
  `${n} ${n === 1 ? singular : pluralTexto}`;

/**
 * Avance de un pedido o línea en palabras, con el mismo vocabulario que la
 * barra de avance. El punto de venta no ve lo que está "en compra": para él
 * son unidades pendientes.
 */
export function describirAvance(
  desglose: DesgloseBucketsPedido,
  enCompra: number | undefined,
  esCentral: boolean
): string[] {
  const compra = esCentral ? Math.max(0, enCompra ?? 0) : 0;
  const sinCubrir = Math.max(0, desglose.sinStock - compra);
  const partes: string[] = [];
  if (desglose.recibido > 0) partes.push(plural(desglose.recibido, 'recibida', 'recibidas'));
  if (desglose.enviado > 0) partes.push(`${desglose.enviado} en camino`);
  if (desglose.sinEnviar > 0) {
    partes.push(
      esCentral
        ? plural(desglose.sinEnviar, 'reservada', 'reservadas')
        : plural(desglose.sinEnviar, 'preparada', 'preparadas')
    );
  }
  if (compra > 0) partes.push(`${compra} en compra`);
  if (sinCubrir > 0) {
    partes.push(esCentral ? `${sinCubrir} sin cubrir` : plural(sinCubrir, 'pendiente', 'pendientes'));
  }
  return partes;
}

export function autoDistribuirPorAntiguedad(
  lineas: LineaPendienteComprasRef[],
  totalDisponible: number
): Record<string, number> {
  const ordenadas = [...lineas].sort((a, b) => {
    const diff = new Date(a.fecha).getTime() - new Date(b.fecha).getTime();
    if (diff !== 0) return diff;
    return a.pedidoNumero.localeCompare(b.pedidoNumero);
  });
  let restante = Math.max(0, Math.floor(totalDisponible));
  const resultado: Record<string, number> = {};

  for (const linea of ordenadas) {
    const asignar = Math.min(linea.cantidadPendiente, restante);
    resultado[linea.lineaId] = asignar;
    restante -= asignar;
  }
  return resultado;
}

export function autoDistribuirPorUrgencia(
  lineas: LineaPendienteComprasRef[],
  totalDisponible: number
): Record<string, number> {
  const ordenadas = [...lineas].sort((a, b) => {
    const diffUrg = PESO_URGENCIA[b.urgencia] - PESO_URGENCIA[a.urgencia];
    if (diffUrg !== 0) return diffUrg;
    const diffFecha = new Date(a.fecha).getTime() - new Date(b.fecha).getTime();
    if (diffFecha !== 0) return diffFecha;
    return a.pedidoNumero.localeCompare(b.pedidoNumero);
  });
  let restante = Math.max(0, Math.floor(totalDisponible));
  const resultado: Record<string, number> = {};

  for (const linea of ordenadas) {
    const asignar = Math.min(linea.cantidadPendiente, restante);
    resultado[linea.lineaId] = asignar;
    restante -= asignar;
  }
  return resultado;
}

export type ModoLoteCompras = 'traslado' | 'compra';

export interface ValidacionProductoLote {
  valido: boolean;
  errores: string[];
  totalAsignado: number;
  totalDisponible: number;
  remanenteSinAsignar: number;
}

export interface ValidacionLoteResultado {
  valido: boolean;
  errores: string[];
  porProducto: Record<string, ValidacionProductoLote>;
  totalComprado: number;
  totalAsignado: number;
}

export function validarAsignacionesLote(
  modo: ModoLoteCompras,
  demandas: DemandaProductoCompras[],
  comprasPorProducto: Record<string, number>,
  asignadoPorLinea: Record<string, number>,
  proveedorId?: string
): ValidacionLoteResultado {
  const errores: string[] = [];
  const porProducto: Record<string, ValidacionProductoLote> = {};
  let totalComprado = 0;
  let totalAsignado = 0;

  if (modo === 'compra' && (!proveedorId || !proveedorId.trim())) {
    errores.push('Seleccioná un proveedor para registrar la orden de compra.');
  }

  for (const demanda of demandas) {
    const prodErrores: string[] = [];
    const cantidadComprar =
      modo === 'traslado' ? 0 : Math.max(0, Math.floor(comprasPorProducto[demanda.productoId] ?? 0));
    const disponible =
      modo === 'traslado' ? demanda.stockCentralDisponible : cantidadComprar;

    let asignadoProd = 0;
    for (const linea of demanda.lineas) {
      const asig = asignadoPorLinea[linea.lineaId] ?? 0;
      if (!Number.isInteger(asig) || asig < 0) {
        prodErrores.push(`${demanda.productoNombre} (${linea.pedidoNumero}): cantidad inválida.`);
        continue;
      }
      if (asig > linea.cantidadPendiente) {
        prodErrores.push(
          `${demanda.productoNombre} (${linea.pedidoNumero}): no podés asignar más de ${linea.cantidadPendiente} u.`
        );
      }
      asignadoProd += asig;
    }

    if (asignadoProd > disponible) {
      prodErrores.push(
        modo === 'traslado'
          ? `${demanda.productoNombre}: a trasladar (${asignadoProd} u.) supera el stock disponible (${disponible} u.).`
          : `${demanda.productoNombre}: asignado (${asignadoProd} u.) supera la cantidad a comprar (${disponible} u.).`
      );
    }

    porProducto[demanda.productoId] = {
      valido: prodErrores.length === 0,
      errores: prodErrores,
      totalAsignado: asignadoProd,
      totalDisponible: disponible,
      remanenteSinAsignar: disponible - asignadoProd,
    };

    errores.push(...prodErrores);
    totalComprado += cantidadComprar;
    totalAsignado += asignadoProd;
  }

  if (modo === 'traslado' && totalAsignado <= 0) {
    errores.push('Asigná al menos una unidad para confirmar el traslado.');
  }
  if (modo === 'compra' && totalComprado <= 0) {
    errores.push('Ingresá al menos una unidad a comprar para confirmar.');
  }

  return {
    valido: errores.length === 0,
    errores,
    porProducto,
    totalComprado,
    totalAsignado,
  };
}
