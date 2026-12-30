import { ItemListaCliente } from '../../../../../lib/types/ListaPreciosCliente';
import { ColumnaExportable } from '../../../../../components/ExportarColumnasModal/ExportarColumnasModal';
import {
  construirColumnasListaPrecios,
  DefinicionColumnaListaPrecios,
  FilaListaPreciosExport,
} from '../../../../../lib/utils/columnasListaPrecios';

export type FilaExportCliente = FilaListaPreciosExport;

export function aFilaExportCliente(item: ItemListaCliente, sucursalNombre = ''): FilaExportCliente {
  return {
    imagenUrl: item.imagenUrl ?? '',
    codigo: item.codigo,
    nombre: item.nombre,
    marca: item.marca ?? '',
    modelo: item.modelo ?? '',
    categoria: item.tipoNombre ?? '',
    subcategoria: item.subtipoNombre ?? '',
    sucursalNombre: item.sucursalNombre ?? sucursalNombre,
    activo: item.activo ?? true,
    costoReposicion: item.costoReposicion ?? null,
    precioListaArs: item.precioListaArs ?? null,
    precioListaUsd: item.precioListaUsd ?? null,
    precioFinalArs: item.precioFinalArs,
    precioFinalUsd: item.precioFinalUsd,
    iva: item.iva ?? null,
    margenMinimo: item.margenMinimo ?? null,
    stockMinimo: item.stockMinimo ?? null,
    cantidadDisponible: item.cantidadDisponible ?? null,
    cantidadReservada: item.cantidadReservada ?? null,
    monedaReferencia: item.monedaReferencia ?? 'ARS',
  };
}

export type DefinicionColumnaCliente = DefinicionColumnaListaPrecios;

const columnasClienteBase = construirColumnasListaPrecios({
  subcategoriaKey: 'subcategoria',
  precioListaArsKey: 'precioListaArs',
  precioListaUsdKey: 'precioListaUsd',
  precioFinalArsKey: 'precioClienteArs',
  precioFinalUsdKey: 'precioClienteUsd',
  precioFinalArsLabel: 'Precio cliente ARS',
  precioFinalUsdLabel: 'Precio cliente USD',
});

export const COLUMNAS_EXPORT_CLIENTE = columnasClienteBase.excel;

export const PDF_COLUMNAS_EXPORT_CLIENTE = columnasClienteBase.pdf;

export const DEFAULT_EXPORT_COLUMN_KEYS_CLIENTE = columnasClienteBase.defaultKeys;

export function columnasElegiblesCliente(hayCotizacion: boolean, formato: 'pdf' | 'excel' = 'excel'): ColumnaExportable[] {
  const fuente = formato === 'pdf' ? PDF_COLUMNAS_EXPORT_CLIENTE : COLUMNAS_EXPORT_CLIENTE;
  return fuente.map((c) => ({
    key: c.key,
    label: c.label,
    grupo: c.grupo,
    noDisponible: c.esUsd && !hayCotizacion ? 'Configurá la cotización del dólar para incluirla' : undefined,
  }));
}

/** Devuelve solo columnas habilitadas en su orden de definición. */
export function resolverColumnasCliente(
  claves: readonly string[],
  hayCotizacion: boolean,
  formato: 'pdf' | 'excel' = 'excel'
): DefinicionColumnaCliente[] {
  const fuente = formato === 'pdf' ? PDF_COLUMNAS_EXPORT_CLIENTE : COLUMNAS_EXPORT_CLIENTE;
  return fuente.filter((c) => claves.includes(c.key) && (!c.esUsd || hayCotizacion));
}
