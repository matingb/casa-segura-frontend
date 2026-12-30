import { ContextoMonetario } from '../types/Moneda';
import { formatFecha } from './formatters';
import { Dinero } from './precio';
export function fechaArchivoBuenosAires(fecha = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha);
}
export function numeroExcel(valor: number | string | null | undefined): number | string {
  if (valor == null) return '';
  const decimal = new Dinero(valor);
  // Excel conserva 15 cifras significativas. Un valor mayor se conserva como texto.
  return decimal.precision() <= 15 ? decimal.toNumber() : decimal.toString();
}
/** `region`: región cuyo descuento se aplicó a la lista general de la sucursal, si hubo. */
export function metadatosPrecios(contexto: ContextoMonetario | null | undefined, legado: boolean, sucursal: string, cliente?: string, region?: string | null): Array<[string, string]> {
  const origen = cliente ? 'Precios de sucursal con descuentos del cliente'
    : region ? 'Precios de sucursal con descuento de región, sin descuentos de cliente'
      : 'Precios de sucursal sin descuentos de cliente';
  return [ ['Origen', origen],
    ['Sucursal', sucursal], ...(region ? [['Región', region] as [string, string]] : []), ...(cliente ? [['Cliente', cliente] as [string, string]] : []),
    ['1 USD = ARS', contexto?.cotizacion_usd_ars ?? 'Sin cotización: equivalente USD no disponible'],
    ['Origen de cotización', contexto?.origen === 'SUCURSAL' ? 'Propia del PDV' : 'General de la empresa'],
    ['PDV de la cotización', contexto?.sucursal_nombre ?? (contexto?.sucursal_id ? contexto.sucursal_id : 'Catálogo global')],
    ['Cotización actualizada', formatFecha(contexto?.actualizada_at ?? '')],
    ['Generado (America/Buenos_Aires)', formatFecha(new Date().toISOString())],
    ['Precisión', 'ARS 2 decimales · USD 4 decimales · cotización 6 decimales'],
    ['Revisión', legado ? 'Incluye precios heredados pendientes de confirmación; referencia ARS provisional.' : 'Precios con referencia declarada'],
  ];
}
export interface SubgrupoExport<T> {
  subcategoria: string;
  items: T[];
}

export interface GrupoCategoriaExport<T> {
  categoria: string;
  subgrupos: SubgrupoExport<T>[];
}

const SIN_CATEGORIA = 'Sin categoría';
const SIN_SUBCATEGORIA = 'Sin subcategoría';

function compararEtiquetas(a: string, b: string, sinEtiqueta: string): number {
  if (a === b) return 0;
  if (a === sinEtiqueta) return 1;
  if (b === sinEtiqueta) return -1;
  return a.localeCompare(b);
}

/** Agrupa ítems por categoría (título mayor) y subcategoría (título menor) para exportación. */
export function agruparPorCategoriaYSubcategoria<T>(
  items: readonly T[],
  getCategoria: (item: T) => string | null | undefined,
  getSubcategoria: (item: T) => string | null | undefined
): GrupoCategoriaExport<T>[] {
  const categorias = new Map<string, Map<string, T[]>>();
  for (const item of items) {
    const categoria = getCategoria(item)?.trim() || SIN_CATEGORIA;
    const subcategoria = getSubcategoria(item)?.trim() || SIN_SUBCATEGORIA;
    let subgrupos = categorias.get(categoria);
    if (!subgrupos) {
      subgrupos = new Map();
      categorias.set(categoria, subgrupos);
    }
    let lista = subgrupos.get(subcategoria);
    if (!lista) {
      lista = [];
      subgrupos.set(subcategoria, lista);
    }
    lista.push(item);
  }
  return Array.from(categorias.entries())
    .sort(([a], [b]) => compararEtiquetas(a, b, SIN_CATEGORIA))
    .map(([categoria, subgrupos]) => ({
      categoria,
      subgrupos: Array.from(subgrupos.entries())
        .sort(([a], [b]) => compararEtiquetas(a, b, SIN_SUBCATEGORIA))
        .map(([subcategoria, grupoItems]) => ({ subcategoria, items: grupoItems })),
    }));
}

export function validarSnapshotPrecios(contextos: Array<ContextoMonetario | undefined>, contexto: ContextoMonetario | null | undefined) {
  const origen = (c?: ContextoMonetario | null) => c?.origen ?? (c?.sucursal_id ? 'SUCURSAL' : 'TENANT');
  if (contextos.some(c => c && (
    c.cotizacion_version !== contexto?.cotizacion_version ||
    c.cotizacion_usd_ars !== contexto?.cotizacion_usd_ars ||
    (c.sucursal_id ?? null) !== (contexto?.sucursal_id ?? null) ||
    origen(c) !== origen(contexto)
  ))) throw new Error('La lista contiene cotizaciones de distintos contextos. Recargá antes de exportar.');
}
