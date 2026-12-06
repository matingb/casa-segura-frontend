import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { StockItem } from '../../../../lib/types/Stock';
import { ContextoMonetario } from '../../../../lib/types/Moneda';
import { formatARS, formatPorcentaje, formatUSD } from '../../../../lib/utils/formatters';
import { fechaArchivoBuenosAires, metadatosPrecios, validarSnapshotPrecios } from '../../../../lib/utils/exportacion-precios';
import { PreciosSucursal } from '../_hooks/useListaPrecios';
import { COLUMNA_IMAGEN_PDF, PDF_EXPORT_COLUMNS } from './exportColumns';

const MARGEN = 16;
const LADO_MINIATURA = 16;

export function crearPdfListaPrecios(items: StockItem[], selectedKeys: string[], sucursalNombre: string, getSubtipoNombre: (id: string) => string, contexto?: ContextoMonetario | null, precios: PreciosSucursal = new Map(), regionNombre?: string | null, miniaturas?: ReadonlyMap<string, string>) {
  validarSnapshotPrecios(items.map(i => i.contextoMonetario), contexto);
  const columnas = PDF_EXPORT_COLUMNS.filter(c => selectedKeys.includes(c.key));
  if (columnas.length === 0) throw new Error('Seleccioná al menos una columna para exportar.');
  const anchos = columnas.map(c => c.key === 'nombre' ? 42 : 23);
  const columnaImagen = columnas.findIndex(c => c.key === COLUMNA_IMAGEN_PDF);
  const identificador = columnas.findIndex(c => c.key === 'codigo' || c.key === 'nombre');
  const orientation = anchos.reduce((total, ancho) => total + ancho, 0) > 210 - MARGEN * 2 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const anchoPagina = doc.internal.pageSize.getWidth();
  const altoPagina = doc.internal.pageSize.getHeight();
  doc.setFontSize(16); doc.text('Lista de precios', 16, 16);
  doc.setFontSize(8);
  let y = 23;
  for (const [label, value] of metadatosPrecios(contexto, items.some(i => i.precio?.estado === 'LEGADO_PENDIENTE_REVISION'), sucursalNombre, undefined, regionNombre)) {
    const lineas = doc.splitTextToSize(`${label}: ${value}`, anchoPagina - MARGEN * 2);
    doc.text(lineas, 16, y); y += lineas.length * 4;
  }
  autoTable(doc, {
    startY: y + 3, margin: { top: 16, right: 16, bottom: 16, left: 16 },
    head: [columnas.map(c => c.label)],
    body: items.map(item => {
      const precio = precios.get(item.id);
      const subcategoria = getSubtipoNombre(item.subtipoId);
      return columnas.map(c => {
        const valor = c.getValue(item, subcategoria, precio);
        if (valor == null) return '—';
        if (c.key.endsWith('Ars') || c.key === 'costoReposicion') return formatARS(String(valor));
        if (c.key.endsWith('Usd')) return formatUSD(String(valor));
        return c.label.endsWith('(%)') ? formatPorcentaje(valor as number | string) : String(valor);
      });
    }),
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: identificador >= 0 ? identificador : undefined,
    rowPageBreak: columnaImagen >= 0 ? 'avoid' : 'auto',
    showHead: 'everyPage', theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [38, 85, 145], textColor: 255 },
    columnStyles: Object.fromEntries(columnas.map((c, i) => [i, {
      cellWidth: anchos[i],
      halign: c.key.endsWith('Ars') || c.key.endsWith('Usd') || c.key === 'costoReposicion' ? 'right' : 'left',
    }])),
    didParseCell: ({ cell, column, section }) => {
      if (section === 'body' && column.index === columnaImagen) cell.styles.minCellHeight = LADO_MINIATURA + 4;
    },
    didDrawCell: ({ cell, column, row, section }) => {
      if (section !== 'body' || column.index !== columnaImagen || cell.height < LADO_MINIATURA) return;
      const miniatura = miniaturas?.get(items[row.index]?.imagenUrl);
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
export function exportarListaPreciosPdf(items: StockItem[], selectedKeys: string[], sucursalNombre: string, getSubtipoNombre: (id: string) => string, contexto?: ContextoMonetario | null, precios?: PreciosSucursal, regionNombre?: string | null, miniaturas?: ReadonlyMap<string, string>) {
  const nombre = [sucursalNombre, regionNombre].filter(Boolean).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  crearPdfListaPrecios(items, selectedKeys, sucursalNombre, getSubtipoNombre, contexto, precios, regionNombre, miniaturas).save(`lista-precios-${nombre}-${fechaArchivoBuenosAires()}.pdf`);
}
