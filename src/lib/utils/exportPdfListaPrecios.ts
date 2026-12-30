import { jsPDF } from 'jspdf';
import { autoTable, RowInput } from 'jspdf-autotable';
import { GrupoCategoriaExport } from './exportacion-precios';

export const COLUMNA_IMAGEN_PDF = 'imagen';

const MARGEN = 16;
const LADO_MINIATURA = 16;

export interface PdfColumnaConfig<T> {
  key: string;
  label: string;
  anchoBase: number;
  alineacion?: 'left' | 'right';
  valorCelda: (item: T) => string;
}

export interface CrearPdfAgrupadoParams<T> {
  grupos: GrupoCategoriaExport<T>[];
  columnas: PdfColumnaConfig<T>[];
  metadatos: Array<[string, string]>;
  miniaturas?: ReadonlyMap<string, string>;
  getImagenUrl?: (item: T) => string | null | undefined;
  footerTexto?: (page: number, total: number) => string;
}

/** Genera un PDF A4 de lista de precios agrupado por categoría y subcategoría, con soporte de miniaturas. */
export function crearPdfListaPreciosAgrupada<T>({
  grupos,
  columnas: columnasEntrada,
  metadatos,
  miniaturas,
  getImagenUrl,
  footerTexto = (page, total) => `Página ${page} de ${total}`,
}: CrearPdfAgrupadoParams<T>): jsPDF {
  let columnas = [...columnasEntrada];
  if (columnas.length === 0) throw new Error('Seleccioná al menos una columna para exportar.');

  const sumaPrevia = columnas.reduce((total, c) => total + c.anchoBase, 0);
  const orientation = sumaPrevia > 210 - MARGEN * 2 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const anchoPagina = doc.internal.pageSize.getWidth();
  const altoPagina = doc.internal.pageSize.getHeight();
  const anchoDisponible = anchoPagina - MARGEN * 2;
  const dividirHorizontalmente = sumaPrevia > anchoDisponible;

  const identificadorInicial = columnas.findIndex((c) => c.key === 'codigo' || c.key === 'nombre');
  if (dividirHorizontalmente && identificadorInicial > 0) {
    const [colIdentificador] = columnas.splice(identificadorInicial, 1);
    columnas = [colIdentificador, ...columnas];
  }

  const sumaBase = columnas.reduce((total, c) => total + c.anchoBase, 0);
  const columnaImagen = columnas.findIndex((c) => c.key === COLUMNA_IMAGEN_PDF);
  const identificador = columnas.findIndex((c) => c.key === 'codigo' || c.key === 'nombre');
  const expandir = sumaBase < anchoDisponible;
  const factor = expandir ? (anchoDisponible - 0.05) / sumaBase : 1;
  const anchos = columnas.map((c) => c.anchoBase * factor);

  doc.setFontSize(16);
  doc.text('Lista de precios', MARGEN, 16);
  doc.setFontSize(8);
  let y = 23;
  for (const [label, value] of metadatos) {
    const lineas = doc.splitTextToSize(`${label}: ${value}`, anchoDisponible);
    doc.text(lineas, MARGEN, y);
    y += lineas.length * 4;
  }

  const body: RowInput[] = [];
  const rowItems: (T | null)[] = [];
  for (const grupo of grupos) {
    body.push([
      {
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
      },
    ]);
    rowItems.push(null);

    for (const subgrupo of grupo.subgrupos) {
      body.push([
        {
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
        },
      ]);
      rowItems.push(null);

      for (const item of subgrupo.items) {
        body.push(columnas.map((c) => c.valorCelda(item)));
        rowItems.push(item);
      }
    }
  }

  autoTable(doc, {
    startY: y + 3,
    margin: { top: MARGEN, right: MARGEN, bottom: 16, left: MARGEN },
    tableWidth: expandir ? anchoDisponible : 'auto',
    head: [columnas.map((c) => c.label)],
    body,
    horizontalPageBreak: dividirHorizontalmente,
    horizontalPageBreakRepeat: dividirHorizontalmente && identificador >= 0 ? identificador : undefined,
    rowPageBreak: columnaImagen >= 0 ? 'avoid' : 'auto',
    showHead: 'everyPage',
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [38, 85, 145], textColor: 255 },
    columnStyles: Object.fromEntries(
      columnas.map((c, i) => [
        i,
        {
          cellWidth: anchos[i],
          halign: c.alineacion ?? 'left',
        },
      ])
    ),
    didParseCell: ({ cell, column, row, section }) => {
      if (section === 'body' && column.index === columnaImagen && rowItems[row.index]) {
        cell.styles.minCellHeight = LADO_MINIATURA + 4;
      }
    },
    didDrawCell: ({ cell, column, row, section }) => {
      if (section !== 'body' || column.index !== columnaImagen || cell.height < LADO_MINIATURA) return;
      const item = rowItems[row.index];
      if (!item || !getImagenUrl) return;
      const url = getImagenUrl(item);
      if (!url) return;
      const miniatura = miniaturas?.get(url);
      if (!miniatura) return;
      const x = cell.x + (cell.width - LADO_MINIATURA) / 2;
      const cellY = cell.y + (cell.height - LADO_MINIATURA) / 2;
      doc.addImage(miniatura, 'JPEG', x, cellY, LADO_MINIATURA, LADO_MINIATURA);
    },
  });

  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.text(footerTexto(page, total), anchoPagina - MARGEN, altoPagina - 8, { align: 'right' });
  }
  return doc;
}
