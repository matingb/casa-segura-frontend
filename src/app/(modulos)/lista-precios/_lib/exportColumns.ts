import { StockItem } from '../../../../lib/types/Stock';
import {
  agruparPorCategoriaYSubcategoria as agruparGenerico,
  GrupoCategoriaExport as GrupoCategoriaGenerico,
  SubgrupoExport as SubgrupoGenerico,
} from '../../../../lib/utils/exportacion-precios';
import {
  construirColumnasListaPrecios,
  DefinicionColumnaListaPrecios,
  FilaListaPreciosExport,
} from '../../../../lib/utils/columnasListaPrecios';
import { COLUMNA_IMAGEN_PDF } from '../../../../lib/utils/exportPdfListaPrecios';
import { ItemConMargenCalculado } from '../../../../lib/types/ListaPreciosCliente';

export interface ExportColumn {
  key: string;
  label: string;
  grupo?: string;
  /** `precio` = el mismo producto con los descuentos generales de la sucursal (si se calcularon). */
  getValue: (
    item: StockItem,
    subtipoNombre: string,
    precio?: ItemConMargenCalculado,
    categoriaNombre?: string | null
  ) => string | number | boolean | null;
}

export function stockItemAFilaExport(
  item: StockItem,
  subtipoNombre: string,
  precio?: ItemConMargenCalculado,
  categoriaNombre?: string | null
): FilaListaPreciosExport {
  return {
    imagenUrl: item.imagenUrl,
    codigo: item.codigo,
    nombre: item.nombre,
    marca: item.marca,
    modelo: item.modelo,
    categoria: categoriaNombre ?? '',
    subcategoria: subtipoNombre,
    sucursalNombre: item.sucursalNombre,
    activo: item.activo,
    costoReposicion: item.costoReposicion,
    precioListaArs: item.precio?.ars ?? item.precioVentaArs,
    precioListaUsd: item.precio?.usd ?? item.precioVentaUsd,
    precioFinalArs: precio?.precioFinalArs ?? item.precio?.ars ?? item.precioVentaArs,
    precioFinalUsd: precio ? precio.precioFinalUsd : (item.precio?.usd ?? item.precioVentaUsd),
    iva: item.iva,
    margenMinimo: item.margenMinimo,
    stockMinimo: item.stockMinimo,
    cantidadDisponible: item.cantidadDisponible,
    cantidadReservada: item.cantidadReservada,
    monedaReferencia: item.precio?.moneda_referencia ?? 'ARS',
  };
}

const columnasBase = construirColumnasListaPrecios();

function adaptarColumna(col: DefinicionColumnaListaPrecios): ExportColumn {
  return {
    key: col.key,
    label: col.label,
    grupo: col.grupo,
    getValue: (item, subtipoNombre, precio, categoriaNombre) =>
      col.excel(stockItemAFilaExport(item, subtipoNombre, precio, categoriaNombre)),
  };
}

export const EXPORT_COLUMNS: ExportColumn[] = columnasBase.excel.map(adaptarColumna);

export { COLUMNA_IMAGEN_PDF };

export const PDF_EXPORT_COLUMNS: ExportColumn[] = columnasBase.pdf.map(adaptarColumna);

export const PDF_COLUMNAS_DEFINICION = columnasBase.pdf;

export const DEFAULT_EXPORT_COLUMN_KEYS = columnasBase.defaultKeys;

export type SubgrupoExport = SubgrupoGenerico<StockItem>;
export type GrupoCategoriaExport = GrupoCategoriaGenerico<StockItem>;

/** Agrupa ítems por categoría (título mayor) y subcategoría (título menor) para exportación. */
export function agruparPorCategoriaYSubcategoria(
  items: StockItem[],
  getSubtipoNombre: (id: string) => string,
  getCategoriaNombre?: (id: string) => string | null
): GrupoCategoriaExport[] {
  return agruparGenerico(
    items,
    (item) => getCategoriaNombre?.(item.subtipoId),
    (item) => getSubtipoNombre(item.subtipoId)
  );
}
