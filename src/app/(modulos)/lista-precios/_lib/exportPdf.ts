import { StockItem } from '../../../../lib/types/Stock';
import { ContextoMonetario } from '../../../../lib/types/Moneda';
import { formatARS, formatPorcentaje, formatUSD } from '../../../../lib/utils/formatters';
import { fechaArchivoBuenosAires, metadatosPrecios, validarSnapshotPrecios } from '../../../../lib/utils/exportacion-precios';
import { crearPdfListaPreciosAgrupada } from '../../../../lib/utils/exportPdfListaPrecios';
import { PreciosSucursal } from '../_hooks/useListaPrecios';
import { agruparPorCategoriaYSubcategoria, PDF_EXPORT_COLUMNS } from './exportColumns';

export function crearPdfListaPrecios(
  items: StockItem[],
  selectedKeys: string[],
  sucursalNombre: string,
  getSubtipoNombre: (id: string) => string,
  contexto?: ContextoMonetario | null,
  precios: PreciosSucursal = new Map(),
  regionNombre?: string | null,
  miniaturas?: ReadonlyMap<string, string>,
  getCategoriaNombre?: (id: string) => string | null
) {
  validarSnapshotPrecios(items.map((i) => i.contextoMonetario), contexto);
  const columnas = PDF_EXPORT_COLUMNS.filter((c) => selectedKeys.includes(c.key));
  const grupos = agruparPorCategoriaYSubcategoria(items, getSubtipoNombre, getCategoriaNombre);

  return crearPdfListaPreciosAgrupada<StockItem>({
    grupos,
    columnas: columnas.map((c) => ({
      key: c.key,
      label: c.label,
      anchoBase: c.key === 'nombre' ? 42 : 23,
      alineacion: c.key.endsWith('Ars') || c.key.endsWith('Usd') || c.key === 'costoReposicion' ? 'right' : 'left',
      valorCelda: (item) => {
        const valor = c.getValue(item, getSubtipoNombre(item.subtipoId), precios.get(item.id));
        if (valor == null) return '—';
        if (c.key.endsWith('Ars') || c.key === 'costoReposicion') return formatARS(String(valor));
        if (c.key.endsWith('Usd')) return formatUSD(String(valor));
        return c.label.endsWith('(%)') ? formatPorcentaje(valor as number | string) : String(valor);
      },
    })),
    metadatos: metadatosPrecios(
      contexto,
      items.some((i) => i.precio?.estado === 'LEGADO_PENDIENTE_REVISION'),
      sucursalNombre,
      undefined,
      regionNombre
    ),
    miniaturas,
    getImagenUrl: (item) => item.imagenUrl,
    footerTexto: (page, total) =>
      `Página ${page} de ${total} · 1 USD = ARS ${formatARS(contexto?.cotizacion_usd_ars)} · ${contexto?.origen === 'SUCURSAL' ? 'propia' : 'general'}`,
  });
}

export function exportarListaPreciosPdf(
  items: StockItem[],
  selectedKeys: string[],
  sucursalNombre: string,
  getSubtipoNombre: (id: string) => string,
  contexto?: ContextoMonetario | null,
  precios?: PreciosSucursal,
  regionNombre?: string | null,
  miniaturas?: ReadonlyMap<string, string>,
  getCategoriaNombre?: (id: string) => string | null
) {
  const nombre = [sucursalNombre, regionNombre].filter(Boolean).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  crearPdfListaPrecios(items, selectedKeys, sucursalNombre, getSubtipoNombre, contexto, precios, regionNombre, miniaturas, getCategoriaNombre)
    .save(`lista-precios-${nombre}-${fechaArchivoBuenosAires()}.pdf`);
}
