import { StockItem } from '../../../../lib/types/Stock';
import {
  agruparPorCategoriaYSubcategoria as agruparGenerico,
  GrupoCategoriaExport as GrupoCategoriaGenerico,
  numeroExcel,
  SubgrupoExport as SubgrupoGenerico,
} from '../../../../lib/utils/exportacion-precios';
import { COLUMNA_IMAGEN_PDF } from '../../../../lib/utils/exportPdfListaPrecios';
import { ItemConMargenCalculado } from '../../../../lib/types/ListaPreciosCliente';

export interface ExportColumn {
  key: string;
  label: string;
  /** `precio` = el mismo producto con los descuentos generales de la sucursal (si se calcularon). */
  getValue: (item: StockItem, subtipoNombre: string, precio?: ItemConMargenCalculado) => string | number | boolean | null;
}

export const EXPORT_COLUMNS: ExportColumn[] = [
  { key: 'codigo', label: 'Código', getValue: (item) => item.codigo },
  { key: 'nombre', label: 'Nombre', getValue: (item) => item.nombre },
  { key: 'marca', label: 'Marca', getValue: (item) => item.marca },
  { key: 'modelo', label: 'Modelo', getValue: (item) => item.modelo },
  { key: 'subtipo', label: 'Subcategoría', getValue: (_item, subtipoNombre) => subtipoNombre },
  { key: 'sucursalNombre', label: 'Sucursal', getValue: (item) => item.sucursalNombre },
  { key: 'activo', label: 'Estado', getValue: (item) => (item.activo ? 'Habilitado' : 'Deshabilitado') },
  { key: 'costoReposicion', label: 'Costo de reposición', getValue: (item) => item.costoReposicion },
  { key: 'precioVentaArs', label: 'Precio de lista ARS', getValue: (item) => numeroExcel(item.precio?.ars ?? item.precioVentaArs) },
  { key: 'precioVentaUsd', label: 'Precio de lista USD', getValue: (item) => numeroExcel(item.precio?.usd ?? item.precioVentaUsd) },
  // Sin columna de descuento: el archivo lleva el precio de lista y el final.
  { key: 'precioFinalArs', label: 'Precio final ARS', getValue: (item, _s, precio) => numeroExcel(precio?.precioFinalArs ?? item.precio?.ars ?? item.precioVentaArs) },
  { key: 'precioFinalUsd', label: 'Precio final USD', getValue: (item, _s, precio) => numeroExcel(precio ? precio.precioFinalUsd : item.precio?.usd ?? item.precioVentaUsd) },
  { key: 'iva', label: 'IVA (%)', getValue: (item) => item.iva },
  { key: 'margenMinimo', label: 'Margen mínimo (%)', getValue: (item) => item.margenMinimo },
  { key: 'stockMinimo', label: 'Stock mínimo', getValue: (item) => item.stockMinimo },
  { key: 'cantidadDisponible', label: 'Cantidad disponible', getValue: (item) => item.cantidadDisponible },
  { key: 'cantidadReservada', label: 'Cantidad reservada', getValue: (item) => item.cantidadReservada },
];

export { COLUMNA_IMAGEN_PDF };

export const PDF_EXPORT_COLUMNS: ExportColumn[] = [
  { key: COLUMNA_IMAGEN_PDF, label: 'Imagen', getValue: () => '' },
  ...EXPORT_COLUMNS,
  { key: 'monedaReferencia', label: 'Moneda de referencia', getValue: (item) => item.precio?.moneda_referencia ?? 'ARS' },
];

export const DEFAULT_EXPORT_COLUMN_KEYS = [
  'codigo',
  'nombre',
  'marca',
  'modelo',
  'precioVentaArs',
  'precioVentaUsd',
  'precioFinalArs',
  'precioFinalUsd',
  'iva',
  'activo',
];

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
