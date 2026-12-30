import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { fechaArchivoBuenosAires, numeroExcel } from './exportacion-precios';
import { crearLibroListaPrecios } from '../../app/(modulos)/lista-precios/_lib/exportExcel';
import { crearPdfListaPrecios } from '../../app/(modulos)/lista-precios/_lib/exportPdf';
import { crearLibroListaPreciosCliente } from '../../app/(modulos)/clientes/_components/ClienteListaPreciosModal/exportExcelCliente';
import { crearPdfListaPreciosCliente } from '../../app/(modulos)/clientes/_components/ClienteListaPreciosModal/exportPdfCliente';
import { aFilaExportCliente, COLUMNAS_EXPORT_CLIENTE, PDF_COLUMNAS_EXPORT_CLIENTE } from '../../app/(modulos)/clientes/_components/ClienteListaPreciosModal/columnasExportCliente';
import { StockItem } from '../types/Stock';
import { ItemConMargenCalculado } from '../types/ListaPreciosCliente';
import { DEFAULT_EXPORT_COLUMN_KEYS, PDF_EXPORT_COLUMNS } from '../../app/(modulos)/lista-precios/_lib/exportColumns';
const contexto = { cotizacion_usd_ars: '1200.000000', cotizacion_version: '3', actualizada_at: '2026-10-04T18:00:00Z' };
const items = Array.from({ length: 25 }, (_, i) => ({ id: String(i), nombre: `Producto ${i}`, codigo: `COD-${i}`, marca: '', modelo: '', subtipoId: 'st', precioVentaArs: i, precioVentaUsd: i === 0 ? null : 0.1234, iva: 21, contextoMonetario: contexto, precio: { moneda_referencia: 'ARS', importe_referencia: String(i), ars: String(i), usd: i === 0 ? null : '0.1234', estado: i === 0 ? 'LEGADO_PENDIENTE_REVISION' : 'VINCULADO' } })) as StockItem[];
describe('Archivos del catálogo', () => {
  it('exporta toda la selección y números USD precisos; ausencia queda vacía', () => {
    const libro = crearLibroListaPrecios(items, ['codigo', 'precioVentaArs', 'precioVentaUsd'], 'Centro', () => 'Subtipo', contexto);
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(libro.Sheets['Lista de precios']);
    expect(rows).toHaveLength(25);
    expect(rows[0]['Precio de lista USD']).toBe('');
    expect(rows[1]['Precio de lista USD']).toBe(0.1234);
    expect(libro.Sheets['Referencia']).toBeDefined();
    expect(JSON.stringify(libro.Sheets['Referencia'])).toContain('pendientes de confirmación');
    expect(crearPdfListaPrecios(items, DEFAULT_EXPORT_COLUMN_KEYS, 'Centro', () => 'Subtipo', contexto).getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });
  it('la lista general exporta precio de lista y final, pero no el descuento', () => {
    const precios = new Map([['1', { precioFinalArs: '0.90', precioFinalUsd: '0.0750', descuentoTotalPorcentaje: 10 } as ItemConMargenCalculado]]);
    const libro = crearLibroListaPrecios(items.slice(0, 2), DEFAULT_EXPORT_COLUMN_KEYS, 'Centro', () => 'Subtipo', contexto, precios);
    const fila = XLSX.utils.sheet_to_json<Record<string, unknown>>(libro.Sheets['Lista de precios'])[1];
    expect(fila).toMatchObject({ 'Precio de lista ARS': 1, 'Precio final ARS': 0.9, 'Precio final USD': 0.075 });
    expect(Object.keys(fila).some(k => k.toLowerCase().includes('descuento'))).toBe(false);
    expect(crearPdfListaPrecios(items.slice(0, 2), DEFAULT_EXPORT_COLUMN_KEYS, 'Centro', () => 'Subtipo', contexto, precios).getNumberOfPages()).toBe(1);
  });
  it('la lista general informa la región con la que se calcularon los precios', () => {
    const conRegion = JSON.stringify(crearLibroListaPrecios(items.slice(0, 1), ['codigo'], 'Centro', () => '', contexto, new Map(), 'Cuyo').Sheets['Referencia']);
    expect(conRegion).toContain('Región');
    expect(conRegion).toContain('Cuyo');
    expect(conRegion).toContain('con descuento de región');
    const sinRegion = JSON.stringify(crearLibroListaPrecios(items.slice(0, 1), ['codigo'], 'Centro', () => '', contexto).Sheets['Referencia']);
    expect(sinRegion).not.toContain('Región');
    expect(crearPdfListaPrecios(items.slice(0, 1), ['codigo'], 'Centro', () => '', contexto, new Map(), 'Cuyo').output()).toContain('Cuyo');
  });
  it('el PDF general incluye solo las columnas elegidas y pagina una selección ancha', () => {
    const pdf = crearPdfListaPrecios(items.slice(0, 1), ['codigo', 'precioFinalArs'], 'Centro', () => '', contexto);
    expect(pdf.output()).toContain('COD-0');
    expect(pdf.output()).toContain('Precio final');
    expect(pdf.output()).not.toContain('Producto 0');
    expect(pdf.output()).not.toContain('Costo de');
    const ancho = crearPdfListaPrecios(items.slice(0, 1), PDF_EXPORT_COLUMNS.map(c => c.key), 'Centro', () => '', contexto);
    expect(ancho.internal.pageSize.getWidth()).toBeGreaterThan(pdf.internal.pageSize.getWidth());
    expect(ancho.getNumberOfPages()).toBeGreaterThan(1);
  });

  it('al incluir Imagen no desplaza las filas de categoría/subcategoría hacia la derecha', () => {
    const seleccionConImagen = ['imagen', 'nombre', 'marca', 'modelo', 'activo', 'precioVentaArs', 'precioVentaUsd', 'precioFinalArs', 'precioFinalUsd', 'iva'];
    const pdf = crearPdfListaPrecios(items.slice(0, 2), seleccionConImagen, 'Centro', () => 'Subtipo', contexto);
    const tabla = (pdf as unknown as { lastAutoTable: { body: Array<{ cells: Record<number, { x: number }> }> } }).lastAutoTable;
    expect(tabla.body[0].cells[0].x).toBe(16);
    expect(tabla.body[1].cells[0].x).toBe(16);
  });
  it('rechaza mezclar versiones y usa la fecha de Buenos Aires', () => {
    expect(() => crearLibroListaPrecios([{ ...items[0], contextoMonetario: { ...contexto, cotizacion_version: '4' } }], ['codigo'], 'Centro', () => '', contexto)).toThrow('distintos contextos');
    const otroPdv = { ...contexto, origen: 'SUCURSAL' as const, sucursal_id: 'sucursal-2', sucursal_nombre: 'Norte' };
    expect(() => crearLibroListaPrecios([{ ...items[0], contextoMonetario: { ...otroPdv, sucursal_id: 'sucursal-1' } }], ['codigo'], 'Norte', () => '', otroPdv)).toThrow('distintos contextos');
    expect(fechaArchivoBuenosAires(new Date('2026-10-05T01:00:00Z'))).toBe('2026-10-04');
    expect(numeroExcel('1234567890123456')).toBe('1234567890123456');
  });
  it('la lista por cliente exporta precio cliente y columnas de la lista de precios elegidas', () => {
    const item = { codigo: 'USD', nombre: 'Producto', marca: 'Marca', modelo: 'MD-1', subtipoNombre: 'Subtipo', precioListaArs: '120000.00', precioListaUsd: '100.0000', descuentoTotalPorcentaje: 10, precioFinalArs: '108000.00', precioFinalUsd: '90.0000', iva: 21, costoReposicion: '80000.00', margenMinimo: 10, stockMinimo: 2, cantidadDisponible: 5, cantidadReservada: 1, sucursalNombre: 'Centro', activo: true, monedaReferencia: 'USD' as const, importeReferencia: '100.0000', importeFinalReferencia: '90.0000', estadoPrecio: 'LEGADO_PENDIENTE_REVISION' as const };
    // Claves inexistentes (ej. descuentoTotalPorcentaje, estadoPrecio) no salen, y las no elegidas tampoco.
    const columnas = ['codigo', 'nombre', 'precioListaArs', 'precioClienteArs', 'precioClienteUsd', 'costoReposicion', 'cantidadDisponible', 'descuentoTotalPorcentaje', 'estadoPrecio'];
    const contextoPdv = { ...contexto, origen: 'SUCURSAL' as const, sucursal_id: 's1', sucursal_nombre: 'Centro' };
    const params = { filas: [aFilaExportCliente(item, 'Centro')], columnas, cliente: { nombre: 'Cliente' }, sucursalNombre: 'Centro', contexto: contextoPdv };
    const libro = crearLibroListaPreciosCliente(params);
    const fila = XLSX.utils.sheet_to_json<Record<string, unknown>>(libro.Sheets['Lista de precios'])[0];
    expect(Object.keys(fila)).toEqual(['Código', 'Nombre', 'Costo de reposición', 'Precio de lista ARS', 'Precio cliente ARS', 'Precio cliente USD', 'Cantidad disponible']);
    expect(fila).toMatchObject({ 'Costo de reposición': 80000, 'Precio de lista ARS': 120000, 'Precio cliente ARS': 108000, 'Precio cliente USD': 90, 'Cantidad disponible': 5 });
    const todo = JSON.stringify(libro.Sheets);
    expect(todo).toContain('Propia del PDV');
    expect(todo).toContain('Cotización actualizada');
    for (const noElegida of ['Descuento', 'Región', 'pendiente', 'LEGADO']) expect(todo).not.toContain(noElegida);
    expect(crearPdfListaPreciosCliente(params).getNumberOfPages()).toBe(1);
  });
  it('solo exporta las columnas elegidas, sin agregar ninguna por su cuenta', () => {
    const filas = [aFilaExportCliente({ codigo: 'A', nombre: 'Producto', subtipoNombre: '', precioListaArs: '10', descuentoTotalPorcentaje: 0, precioFinalArs: '10', precioFinalUsd: null })];
    const libro = crearLibroListaPreciosCliente({ filas, columnas: ['codigo'], cliente: { nombre: 'C' }, sucursalNombre: 'S', contexto });
    expect(Object.keys(XLSX.utils.sheet_to_json<Record<string, unknown>>(libro.Sheets['Lista de precios'])[0])).toEqual(['Código']);
  });
  it('sin cotización no exporta USD y con muchas columnas el PDF va horizontal', () => {
    const sinDolar = { ...contexto, cotizacion_usd_ars: null };
    const filas = [aFilaExportCliente({ codigo: 'A', nombre: 'Producto', subtipoNombre: '', precioListaArs: '10', descuentoTotalPorcentaje: 0, precioFinalArs: '10', precioFinalUsd: null })];
    const libro = crearLibroListaPreciosCliente({ filas, columnas: ['nombre', 'precioClienteArs', 'precioClienteUsd'], cliente: { nombre: 'C' }, sucursalNombre: 'S', contexto: sinDolar });
    expect(Object.keys(XLSX.utils.sheet_to_json<Record<string, unknown>>(libro.Sheets['Lista de precios'])[0])).toEqual(['Nombre', 'Precio cliente ARS']);
    const angosto = crearPdfListaPreciosCliente({ filas, columnas: ['codigo', 'nombre', 'marca', 'modelo', 'precioClienteArs'], cliente: { nombre: 'C' }, sucursalNombre: 'S', contexto });
    const ancho = crearPdfListaPreciosCliente({ filas, columnas: COLUMNAS_EXPORT_CLIENTE.map(c => c.key), cliente: { nombre: 'C' }, sucursalNombre: 'S', contexto });
    expect(angosto.internal.pageSize.getWidth()).toBeLessThan(ancho.internal.pageSize.getWidth());
  });
  it('la lista por cliente agrupa por categoría y subcategoría en PDF/Excel y soporta Imagen solo en PDF', () => {
    const filas = [
      aFilaExportCliente({ codigo: 'S1', nombre: 'Sensor', tipoNombre: 'Alarmas', subtipoNombre: 'Sensores', precioListaArs: '50', descuentoTotalPorcentaje: 0, precioFinalArs: '50', precioFinalUsd: null }),
      aFilaExportCliente({ codigo: 'C1', nombre: 'Cámara', tipoNombre: 'Videovigilancia', subtipoNombre: 'Cámaras', precioListaArs: '100', descuentoTotalPorcentaje: 0, precioFinalArs: '100', precioFinalUsd: null }),
      aFilaExportCliente({ codigo: 'N1', nombre: 'Varios', tipoNombre: '', subtipoNombre: '', precioListaArs: '20', descuentoTotalPorcentaje: 0, precioFinalArs: '20', precioFinalUsd: null }),
    ];
    const libro = crearLibroListaPreciosCliente({ filas, columnas: ['codigo', 'categoria', 'subcategoria', 'imagen'], cliente: { nombre: 'C' }, sucursalNombre: 'S', contexto });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(libro.Sheets['Lista de precios']);
    expect(rows.map((r) => r['Código'])).toEqual(['S1', 'C1', 'N1']);
    expect(rows[0]).toMatchObject({ 'Categoría': 'Alarmas', 'Subcategoría': 'Sensores' });
    expect(Object.keys(rows[0])).not.toContain('Imagen');

    const pdf = crearPdfListaPreciosCliente({
      filas,
      columnas: PDF_COLUMNAS_EXPORT_CLIENTE.map((c) => c.key),
      cliente: { nombre: 'C' },
      sucursalNombre: 'S',
      contexto,
    });
    const tabla = (pdf as unknown as { lastAutoTable: { body: Array<{ cells: Record<number, { x: number }> }> } }).lastAutoTable;
    expect(tabla.body[0].cells[0].x).toBe(16);
    expect(tabla.body[1].cells[0].x).toBe(16);
    expect(pdf.output()).toContain('ALARMAS');
    expect(pdf.output()).toContain('Sensores');
  });
});
