import { formatARS, formatPorcentaje, formatUSD } from './formatters';
import { numeroExcel } from './exportacion-precios';
import { COLUMNA_IMAGEN_PDF } from './exportPdfListaPrecios';

export interface FilaListaPreciosExport {
  imagenUrl?: string;
  codigo: string;
  nombre: string;
  marca: string;
  modelo: string;
  categoria: string;
  subcategoria: string;
  sucursalNombre: string;
  activo: boolean;
  costoReposicion: number | string | null;
  precioListaArs: number | string | null;
  precioListaUsd: number | string | null;
  precioFinalArs: number | string | null;
  precioFinalUsd: number | string | null;
  iva: number | string | null;
  margenMinimo: number | string | null;
  stockMinimo: number | string | null;
  cantidadDisponible: number | string | null;
  cantidadReservada: number | string | null;
  monedaReferencia: string;
}

export type GrupoColumnaListaPrecios = 'Producto' | 'Precios' | 'Stock';

export interface DefinicionColumnaListaPrecios {
  key: string;
  label: string;
  grupo: GrupoColumnaListaPrecios;
  anchoPdf: number;
  numerica?: boolean;
  esUsd?: boolean;
  excel: (fila: FilaListaPreciosExport) => string | number | boolean | null;
  pdf: (fila: FilaListaPreciosExport) => string;
}

export interface OpcionesColumnasListaPrecios {
  subcategoriaKey?: string;
  precioListaArsKey?: string;
  precioListaUsdKey?: string;
  precioFinalArsKey?: string;
  precioFinalUsdKey?: string;
  precioFinalArsLabel?: string;
  precioFinalUsdLabel?: string;
}

const formateaMoneda = (valor: number | string | null, moneda: 'ARS' | 'USD') => {
  if (valor == null) return '—';
  return moneda === 'ARS' ? formatARS(String(valor)) : formatUSD(String(valor));
};

const formateaPorcentajePdf = (valor: number | string | null) => {
  if (valor == null) return '—';
  return formatPorcentaje(valor);
};

const valorTextoPdf = (valor: string | number | boolean | null) => {
  if (valor == null) return '—';
  return String(valor);
};

export function construirColumnasListaPrecios(opciones: OpcionesColumnasListaPrecios = {}): {
  excel: DefinicionColumnaListaPrecios[];
  pdf: DefinicionColumnaListaPrecios[];
  defaultKeys: string[];
} {
  const {
    subcategoriaKey = 'subtipo',
    precioListaArsKey = 'precioVentaArs',
    precioListaUsdKey = 'precioVentaUsd',
    precioFinalArsKey = 'precioFinalArs',
    precioFinalUsdKey = 'precioFinalUsd',
    precioFinalArsLabel = 'Precio final ARS',
    precioFinalUsdLabel = 'Precio final USD',
  } = opciones;

  const excel: DefinicionColumnaListaPrecios[] = [
    { key: 'codigo', label: 'Código', grupo: 'Producto', anchoPdf: 23, excel: (f) => f.codigo, pdf: (f) => valorTextoPdf(f.codigo) },
    { key: 'nombre', label: 'Nombre', grupo: 'Producto', anchoPdf: 42, excel: (f) => f.nombre, pdf: (f) => valorTextoPdf(f.nombre) },
    { key: 'marca', label: 'Marca', grupo: 'Producto', anchoPdf: 23, excel: (f) => f.marca, pdf: (f) => valorTextoPdf(f.marca) },
    { key: 'modelo', label: 'Modelo', grupo: 'Producto', anchoPdf: 23, excel: (f) => f.modelo, pdf: (f) => valorTextoPdf(f.modelo) },
    { key: 'categoria', label: 'Categoría', grupo: 'Producto', anchoPdf: 23, excel: (f) => f.categoria, pdf: (f) => valorTextoPdf(f.categoria) },
    { key: subcategoriaKey, label: 'Subcategoría', grupo: 'Producto', anchoPdf: 23, excel: (f) => f.subcategoria, pdf: (f) => valorTextoPdf(f.subcategoria) },
    { key: 'sucursalNombre', label: 'Sucursal', grupo: 'Producto', anchoPdf: 23, excel: (f) => f.sucursalNombre, pdf: (f) => valorTextoPdf(f.sucursalNombre) },
    {
      key: 'activo',
      label: 'Estado',
      grupo: 'Producto',
      anchoPdf: 23,
      excel: (f) => (f.activo ? 'Habilitado' : 'Deshabilitado'),
      pdf: (f) => (f.activo ? 'Habilitado' : 'Deshabilitado'),
    },
    {
      key: 'costoReposicion',
      label: 'Costo de reposición',
      grupo: 'Precios',
      anchoPdf: 23,
      numerica: true,
      excel: (f) => numeroExcel(f.costoReposicion),
      pdf: (f) => formateaMoneda(f.costoReposicion, 'ARS'),
    },
    {
      key: precioListaArsKey,
      label: 'Precio de lista ARS',
      grupo: 'Precios',
      anchoPdf: 23,
      numerica: true,
      excel: (f) => numeroExcel(f.precioListaArs),
      pdf: (f) => formateaMoneda(f.precioListaArs, 'ARS'),
    },
    {
      key: precioListaUsdKey,
      label: 'Precio de lista USD',
      grupo: 'Precios',
      anchoPdf: 23,
      numerica: true,
      esUsd: true,
      excel: (f) => numeroExcel(f.precioListaUsd),
      pdf: (f) => formateaMoneda(f.precioListaUsd, 'USD'),
    },
    {
      key: precioFinalArsKey,
      label: precioFinalArsLabel,
      grupo: 'Precios',
      anchoPdf: 23,
      numerica: true,
      excel: (f) => numeroExcel(f.precioFinalArs),
      pdf: (f) => formateaMoneda(f.precioFinalArs, 'ARS'),
    },
    {
      key: precioFinalUsdKey,
      label: precioFinalUsdLabel,
      grupo: 'Precios',
      anchoPdf: 23,
      numerica: true,
      esUsd: true,
      excel: (f) => numeroExcel(f.precioFinalUsd),
      pdf: (f) => formateaMoneda(f.precioFinalUsd, 'USD'),
    },
    {
      key: 'iva',
      label: 'IVA (%)',
      grupo: 'Precios',
      anchoPdf: 23,
      numerica: true,
      excel: (f) => numeroExcel(f.iva),
      pdf: (f) => formateaPorcentajePdf(f.iva),
    },
    {
      key: 'margenMinimo',
      label: 'Margen mínimo (%)',
      grupo: 'Precios',
      anchoPdf: 23,
      numerica: true,
      excel: (f) => numeroExcel(f.margenMinimo),
      pdf: (f) => formateaPorcentajePdf(f.margenMinimo),
    },
    {
      key: 'stockMinimo',
      label: 'Stock mínimo',
      grupo: 'Stock',
      anchoPdf: 23,
      numerica: true,
      excel: (f) => numeroExcel(f.stockMinimo),
      pdf: (f) => valorTextoPdf(f.stockMinimo),
    },
    {
      key: 'cantidadDisponible',
      label: 'Cantidad disponible',
      grupo: 'Stock',
      anchoPdf: 23,
      numerica: true,
      excel: (f) => numeroExcel(f.cantidadDisponible),
      pdf: (f) => valorTextoPdf(f.cantidadDisponible),
    },
    {
      key: 'cantidadReservada',
      label: 'Cantidad reservada',
      grupo: 'Stock',
      anchoPdf: 23,
      numerica: true,
      excel: (f) => numeroExcel(f.cantidadReservada),
      pdf: (f) => valorTextoPdf(f.cantidadReservada),
    },
  ];

  const pdf: DefinicionColumnaListaPrecios[] = [
    { key: COLUMNA_IMAGEN_PDF, label: 'Imagen', grupo: 'Producto', anchoPdf: 23, excel: () => '', pdf: () => '' },
    ...excel,
    {
      key: 'monedaReferencia',
      label: 'Moneda de referencia',
      grupo: 'Precios',
      anchoPdf: 23,
      excel: (f) => f.monedaReferencia || 'ARS',
      pdf: (f) => f.monedaReferencia || 'ARS',
    },
  ];

  const defaultKeys = [
    'codigo',
    'nombre',
    'marca',
    'modelo',
    precioListaArsKey,
    precioListaUsdKey,
    precioFinalArsKey,
    precioFinalUsdKey,
    'iva',
    'activo',
  ];

  return { excel, pdf, defaultKeys };
}
