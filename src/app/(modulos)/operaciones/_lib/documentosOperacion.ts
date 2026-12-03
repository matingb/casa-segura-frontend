import type { DocumentoOperacion } from '../../../../lib/types/OperacionDetalle';
import { formatFecha, formatMonto } from '../../../../lib/utils/formatters';

export const etiquetasDocumento: Record<DocumentoOperacion['clase'], string> = {
  RECEPCION: 'Recepción de compra',
  ENTREGA: 'Entrega de venta',
  DESPACHO: 'Despacho',
  INGRESO_TRASLADO: 'Recepción de traslado',
  PAGO: 'Pago',
  COBRO: 'Cobro',
  AJUSTE_STOCK: 'Movimiento de stock',
};

export async function descargarDocumento(documento: DocumentoOperacion, numeroOperacion: string) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const pdf = new jsPDF();
  const financiero = documento.clase === 'PAGO' || documento.clase === 'COBRO';
  pdf.setFontSize(18);
  pdf.text(`${financiero ? 'Comprobante' : 'Remito'} ${documento.numero}`, 14, 20);
  pdf.setFontSize(11);
  const datos = [
    etiquetasDocumento[documento.clase],
    `Operación ${numeroOperacion}`,
    formatFecha(documento.fecha),
    documento.sucursal_nombre,
    documento.usuario_nombre,
  ].filter((valor): valor is string => Boolean(valor));
  pdf.text(datos, 14, 30);
  autoTable(pdf, {
    startY: 33 + datos.length * 5,
    head: [[financiero ? 'Cuenta' : 'Producto', financiero ? 'Importe' : 'Cantidad', 'Fecha efectiva', 'Observación']],
    body: documento.lineas.map((linea) => [
      linea.nombre,
      financiero ? formatMonto(linea.monto ?? 0) : String(linea.cantidad ?? 0),
      linea.fecha ? formatFecha(linea.fecha) : '',
      linea.motivo ?? '',
    ]),
  });
  pdf.save(`${documento.numero}.pdf`);
}
