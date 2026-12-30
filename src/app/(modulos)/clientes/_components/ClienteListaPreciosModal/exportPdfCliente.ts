import { formatARS, formatFecha } from '../../../../../lib/utils/formatters';
import { agruparPorCategoriaYSubcategoria, fechaArchivoBuenosAires } from '../../../../../lib/utils/exportacion-precios';
import { crearPdfListaPreciosAgrupada } from '../../../../../lib/utils/exportPdfListaPrecios';
import { ContextoMonetario } from '../../../../../lib/types/Moneda';
import { FilaExportCliente, resolverColumnasCliente } from './columnasExportCliente';

export interface DatosClienteExport {
  nombre: string;
  razonSocial?: string | null;
  nroDocumento?: string | null;
}

export interface ExportClienteParams {
  filas: FilaExportCliente[];
  columnas: readonly string[];
  cliente: DatosClienteExport;
  sucursalNombre: string;
  contexto?: ContextoMonetario | null;
  miniaturas?: ReadonlyMap<string, string>;
}

/** Encabezado del snapshot exportado, con PDV y contexto monetario aplicado. */
export function encabezadoCliente({ cliente, sucursalNombre, contexto }: ExportClienteParams, incluyeUsd: boolean): Array<[string, string]> {
  const filas: Array<[string, string]> = [
    ['Cliente', [cliente.nombre, cliente.razonSocial].filter(Boolean).join(' · ')],
    ...(cliente.nroDocumento ? [['Documento', cliente.nroDocumento] as [string, string]] : []),
    ['Punto de venta', sucursalNombre],
    ['Snapshot de precios', formatFecha(new Date().toISOString())],
  ];
  if (contexto?.cotizacion_usd_ars) {
    filas.push(['1 USD = ARS', formatARS(contexto.cotizacion_usd_ars)]);
    filas.push(['Origen de cotización', contexto.origen === 'SUCURSAL' ? 'Propia del PDV' : 'General de la empresa']);
    filas.push(['Cotización actualizada', formatFecha(contexto.actualizada_at ?? '')]);
  } else if (incluyeUsd) {
    filas.push(['Cotización', 'No disponible']);
  }
  return filas;
}

export function crearPdfListaPreciosCliente(params: ExportClienteParams) {
  const columnas = resolverColumnasCliente(params.columnas, params.contexto?.cotizacion_usd_ars != null, 'pdf');
  const grupos = agruparPorCategoriaYSubcategoria(params.filas, (f) => f.categoria, (f) => f.subcategoria);

  return crearPdfListaPreciosAgrupada({
    grupos,
    columnas: columnas.map((c) => ({
      key: c.key,
      label: c.label,
      anchoBase: c.anchoPdf,
      alineacion: c.numerica ? 'right' : 'left',
      valorCelda: c.pdf,
    })),
    metadatos: encabezadoCliente(params, columnas.some((c) => c.key === 'precioClienteUsd')),
    miniaturas: params.miniaturas,
    getImagenUrl: (fila) => fila.imagenUrl,
  });
}

export function nombreArchivoCliente(params: ExportClienteParams, extension: 'pdf' | 'xlsx') {
  const slug = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `lista-precios-${slug(params.cliente.nombre)}-${slug(params.sucursalNombre)}-${fechaArchivoBuenosAires()}.${extension}`;
}

export function exportarListaPreciosClientePdf(params: ExportClienteParams) {
  crearPdfListaPreciosCliente(params).save(nombreArchivoCliente(params, 'pdf'));
}
