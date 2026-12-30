import * as XLSX from 'xlsx';
import { agruparPorCategoriaYSubcategoria } from '../../../../../lib/utils/exportacion-precios';
import { ExportClienteParams, encabezadoCliente, nombreArchivoCliente } from './exportPdfCliente';
import { resolverColumnasCliente } from './columnasExportCliente';

export function crearLibroListaPreciosCliente(params: ExportClienteParams) {
  const columnas = resolverColumnasCliente(params.columnas, params.contexto?.cotizacion_usd_ars != null, 'excel');
  const ordenadas = agruparPorCategoriaYSubcategoria(params.filas, (f) => f.categoria, (f) => f.subcategoria)
    .flatMap((grupo) => grupo.subgrupos.flatMap((subgrupo) => subgrupo.items));
  const rows = ordenadas.map((fila) => Object.fromEntries(columnas.map((c) => [c.label, c.excel(fila)])));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows, { header: columnas.map((c) => c.label) }), 'Lista de precios');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(encabezadoCliente(params, columnas.some((c) => c.key === 'precioClienteUsd'))), 'Datos');
  return workbook;
}

export function exportarListaPreciosClienteExcel(params: ExportClienteParams) {
  XLSX.writeFile(crearLibroListaPreciosCliente(params), nombreArchivoCliente(params, 'xlsx'));
}
