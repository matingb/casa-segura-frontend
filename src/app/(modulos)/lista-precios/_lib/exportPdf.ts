import { jsPDF } from 'jspdf';
import { autoTable, RowInput } from 'jspdf-autotable';
import { StockItem } from '../../../../lib/types/Stock';
import { ContextoMonetario } from '../../../../lib/types/Moneda';
import { formatARS, formatPorcentaje, formatUSD } from '../../../../lib/utils/formatters';
import { fechaArchivoBuenosAires, metadatosPrecios, validarSnapshotPrecios } from '../../../../lib/utils/exportacion-precios';
import { PreciosSucursal } from '../_hooks/useListaPrecios';
import { agruparPorCategoriaYSubcategoria, COLUMNA_IMAGEN_PDF, PDF_EXPORT_COLUMNS } from './exportColumns';

const MARGEN = 16;
const LADO_MINIATURA = 16;

export function crearPdfListaPrecios(items: StockItem[], selectedKeys: string[], sucursalNombre: string, getSubtipoNombre: (id: string) => string, contexto?: ContextoMonetario | null, precios: PreciosSucursal = new Map(), regionNombre?: string | null, miniaturas?: ReadonlyMap<string, string>, getCategoriaNombre?: (id: string) => string | null) {
  validarSnapshotPrecios(items.map(i => i.contextoMonetario), contexto);
  let columnas = PDF_EXPORT_COLUMNS.filter(c => selectedKeys.includes(c.key));
  if (columnas.length === 0) throw new Error('Seleccioná al menos una columna para exportar.');
  const anchosPrevios = columnas.map(c => c.key === 'nombre' ? 42 : 23);
  const sumaPrevia = anchosPrevios.reduce((total, ancho) => total + ancho, 0);
  const orientation = sumaPrevia > 210 - MARGEN * 2 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const anchoPagina = doc.internal.pageSize.getWidth();
  const altoPagina = doc.internal.pageSize.getHeight();
  const anchoDisponible = anchoPagina - MARGEN * 2;
  const dividirHorizontalmente = sumaPrevia > anchoDisponible;
  const identificadorInicial = columnas.findIndex(c => c.key === 'codigo' || c.key === 'nombre');
  if (dividirHorizontalmente && identificadorInicial > 0) {
    const [colIdentificador] = columnas.splice(identificadorInicial, 1);
    columnas = [colIdentificador, ...columnas];
  }
  const anchosBase = columnas.map(c => c.key === 'nombre' ? 42 : 23);
  const sumaBase = anchosBase.reduce((total, ancho) => total + ancho, 0);
  const columnaImagen = columnas.findIndex(c => c.key === COLUMNA_IMAGEN_PDF);
  const identificador = columnas.findIndex(c => c.key === 'codigo' || c.key === 'nombre');
  const expandir = sumaBase < anchoDisponible;
  const factor = expandir ? (anchoDisponible - 0.05) / sumaBase : 1;
  const anchos = anchosBase.map((a) => a * factor);
  doc.setFontSize(16); doc.text('Lista de precios', 16, 16);
  doc.setFontSize(8);
  let y = 23;
  for (const [label, value] of metadatosPrecios(contexto, items.some(i => i.precio?.estado === 'LEGADO_PENDIENTE_REVISION'), sucursalNombre, undefined, regionNombre)) {
    const lineas = doc.splitTextToSize(`${label}: ${value}`, anchoDisponible);
    doc.text(lineas, 16, y); y += lineas.length * 4;
  }

  const body: RowInput[] = [];
  const rowItems: (StockItem | null)[] = [];
  for (const grupo of agruparPorCategoriaYSubcategoria(items, getSubtipoNombre, getCategoriaNombre)) {
    body.push([{
      content: grupo.categoria.toUpperCase(),
      colSpan: columnas.length,
      styles: {
        fillColor: [219, 234, 254],
        textColor: [30, 58, 138],
        fontSize: 9.5,
        fontStyle: 'bold',
        halign: 'left',
        cellPadding: { top: 2.6, right: 2.5, bottom: 2.6, left: 2.5 },
      },
    }]);
    rowItems.push(null);

    for (const subgrupo of grupo.subgrupos) {
      body.push([{
        content: subgrupo.subcategoria,
        colSpan: columnas.length,
        styles: {
          fillColor: [241, 245, 249],
          textColor: [51, 65, 85],
          fontSize: 8.2,
          fontStyle: 'bold',
          halign: 'left',
          cellPadding: { top: 1.8, right: 2.5, bottom: 1.8, left: 4.5 },
        },
      }]);
      rowItems.push(null);

      for (const item of subgrupo.items) {
        const precio = precios.get(item.id);
        const subcategoria = getSubtipoNombre(item.subtipoId);
        body.push(columnas.map(c => {
          const valor = c.getValue(item, subcategoria, precio);
          if (valor == null) return '—';
          if (c.key.endsWith('Ars') || c.key === 'costoReposicion') return formatARS(String(valor));
          if (c.key.endsWith('Usd')) return formatUSD(String(valor));
          return c.label.endsWith('(%)') ? formatPorcentaje(valor as number | string) : String(valor);
        }));
        rowItems.push(item);
      }
    }
  }

  autoTable(doc, {
    startY: y + 3, margin: { top: 16, right: 16, bottom: 16, left: 16 },
    tableWidth: expandir ? anchoDisponible : 'auto',
    head: [columnas.map(c => c.label)],
    body,
    horizontalPageBreak: dividirHorizontalmente,
    horizontalPageBreakRepeat: dividirHorizontalmente && identificador >= 0 ? identificador : undefined,
    rowPageBreak: columnaImagen >= 0 ? 'avoid' : 'auto',
    showHead: 'everyPage', theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [38, 85, 145], textColor: 255 },
    columnStyles: Object.fromEntries(columnas.map((c, i) => [i, {
      cellWidth: anchos[i],
      halign: c.key.endsWith('Ars') || c.key.endsWith('Usd') || c.key === 'costoReposicion' ? 'right' : 'left',
    }])),
    didParseCell: ({ cell, column, row, section }) => {
      if (section === 'body' && column.index === columnaImagen && rowItems[row.index]) {
        cell.styles.minCellHeight = LADO_MINIATURA + 4;
      }
    },
    didDrawCell: ({ cell, column, row, section }) => {
      if (section !== 'body' || column.index !== columnaImagen || cell.height < LADO_MINIATURA) return;
      const item = rowItems[row.index];
      if (!item) return;
      const miniatura = miniaturas?.get(item.imagenUrl);
      if (!miniatura) return;
      const x = cell.x + (cell.width - LADO_MINIATURA) / 2;
      const y = cell.y + (cell.height - LADO_MINIATURA) / 2;
      doc.addImage(miniatura, 'JPEG', x, y, LADO_MINIATURA, LADO_MINIATURA);
    },
  });
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page); doc.setFontSize(8);
    doc.text(`Página ${page} de ${total} · 1 USD = ARS ${formatARS(contexto?.cotizacion_usd_ars)} · ${contexto?.origen === 'SUCURSAL' ? 'propia' : 'general'}`, anchoPagina - MARGEN, altoPagina - 8, { align: 'right' });
  }
  return doc;
}
export function exportarListaPreciosPdf(items: StockItem[], selectedKeys: string[], sucursalNombre: string, getSubtipoNombre: (id: string) => string, contexto?: ContextoMonetario | null, precios?: PreciosSucursal, regionNombre?: string | null, miniaturas?: ReadonlyMap<string, string>, getCategoriaNombre?: (id: string) => string | null) {
  const nombre = [sucursalNombre, regionNombre].filter(Boolean).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  crearPdfListaPrecios(items, selectedKeys, sucursalNombre, getSubtipoNombre, contexto, precios, regionNombre, miniaturas, getCategoriaNombre).save(`lista-precios-${nombre}-${fechaArchivoBuenosAires()}.pdf`);
}
