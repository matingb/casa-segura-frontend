import type { OperacionItemInput, RecepcionInicialCompraInput } from '../../../../../lib/types/OperacionCrear';

export type ModoStockCompra = 'unica' | 'porProducto' | 'pendiente';

interface PedidoParaRecepcion {
  id: string;
  sucursalId: string;
  productos: Set<string>;
}

export function resolverStockCompra({
  modo,
  sucursalUnica,
  items,
  sucursales,
  pedido,
}: {
  modo: ModoStockCompra;
  sucursalUnica: string;
  items: OperacionItemInput[];
  sucursales: ReadonlySet<string>;
  pedido?: PedidoParaRecepcion;
}): { recepciones: RecepcionInicialCompraInput[]; error?: string } {
  if (modo === 'pendiente') return { recepciones: [] };
  const recepciones = new Map<string, RecepcionInicialCompraInput>();
  const invalida = (error: string) => ({ recepciones: [], error });

  for (const [indiceItem, item] of items.entries()) {
    if (!item.productoId) continue;
    const destinos = modo === 'unica'
      ? [{ sucursalId: sucursalUnica, cantidad: item.cantidad }]
      : item.destinosStock ?? [];
    const sucursalesDelProducto = new Set<string>();
    let total = 0;
    for (const { sucursalId, cantidad } of destinos) {
      if (!sucursales.has(sucursalId)) return invalida('Elegí una sucursal para cada destino de recepción.');
      if (!cantidad || !Number.isInteger(cantidad) || cantidad < 0) {
        return invalida('Ingresá una cantidad entera mayor a cero para cada destino.');
      }
      if (sucursalesDelProducto.has(sucursalId)) {
        return invalida('Usá una sola fila por sucursal para cada producto.');
      }
      sucursalesDelProducto.add(sucursalId);
      total += cantidad;
      if (total > item.cantidad) {
        return invalida(`Las unidades a recibir de ${item.productoNombre || 'un producto'} superan las compradas.`);
      }
      const recepcion = recepciones.get(sucursalId) ?? { sucursalId, items: [] };
      recepcion.items.push({ indiceItem, cantidad });
      if (pedido?.sucursalId === sucursalId && pedido.productos.has(item.productoId)) {
        recepcion.pedidoReposicionId = pedido.id;
      }
      recepciones.set(sucursalId, recepcion);
    }
  }

  return recepciones.size > 0
    ? { recepciones: [...recepciones.values()] }
    : invalida('Agregá al menos un destino o elegí recibir más adelante.');
}
