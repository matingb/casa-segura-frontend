'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileDown, FileSpreadsheet, Building2, MapPin, Package, Warehouse } from 'lucide-react';
import ActionMenu from '../../../../../components/ui/ActionMenu/ActionMenu';
import Card from '../../../../../components/ui/Card/Card';
import Button from '../../../../../components/ui/Button/Button';
import Table, { TableColumn } from '../../../../../components/ui/Table/Table';
import FilterBar, { FilterField } from '../../../../../components/ui/FilterBar/FilterBar';
import Combobox from '../../../../../components/ui/Combobox/Combobox';
import Pagination from '../../../../../components/ui/Pagination/Pagination';
import { StockItem } from '../../../../../lib/types/Stock';
import { useListaPrecios } from '../../_hooks/useListaPrecios';
import { formatARS, formatPorcentaje } from '../../../../../lib/utils/formatters';
import { nombreNivel, ordenarAportes, porcentajesDescuento } from '../../../../../lib/utils/niveles-descuento';
import Tooltip from '../../../../../components/ui/Tooltip/Tooltip';
import { exportarListaPreciosExcel } from '../../_lib/exportExcel';
import { exportarListaPreciosPdf } from '../../_lib/exportPdf';
import { cargarMiniaturasPdf } from '../../_lib/miniaturasPdf';
import ExportarColumnasModal from '../../../../../components/ExportarColumnasModal/ExportarColumnasModal';
import { COLUMNA_IMAGEN_PDF, EXPORT_COLUMNS, PDF_EXPORT_COLUMNS, DEFAULT_EXPORT_COLUMN_KEYS } from '../../_lib/exportColumns';
import styles from './ListaPreciosCatalogo.module.css';
import ContextoPrecios from '../../../../../components/ContextoPrecios';
import CeldaProducto from '../../../../../components/ui/Table/CeldaProducto';
import { CeldaPrecioCompacta } from '../../../../../components/ui/Table/CeldaPrecio';
import CeldaMargen from '../../../../../components/ui/Table/CeldaMargen';
import CeldaTexto from '../../../../../components/ui/Table/CeldaTexto';
import ChipClasificacion from '../../../../../components/ui/Table/ChipClasificacion';
import { useExportacionCotizacion } from '../../../../../lib/hooks/useExportacionCotizacion';
import { usePersistedState } from '../../../../../lib/hooks/usePersistedState';

const EXPORT_COLUMNS_STORAGE_KEYS: Record<'PDF' | 'Excel', string> = {
  PDF: 'casasegura:lista-precios:export-columns:pdf',
  Excel: 'casasegura:lista-precios:export-columns:excel',
};

const FILTER_FIELDS: FilterField[] = [
  { key: 'marca', label: 'Marca' },
  { key: 'modelo', label: 'Modelo' },
  { key: 'categoria', label: 'Categoría', type: 'multiselect', placeholder: 'Todas' },
  { key: 'subtipo', label: 'Subcategoría', type: 'multiselect', placeholder: 'Todas' },
];

export default function ListaPreciosCatalogo() {
  const router = useRouter();
  const {
    sucursalId,
    getCategoriaNombre,
    getSubtipoNombre,
    sucursalOptions,
    regionId,
    regionOptions,
    regionNombre,
    regionesDisponibles,
    cargandoRegiones,
    contexto, error, actualizarSeleccion, revalidarAcceso, precios,
    puedeExportar, reintentar,
    items,
    pageItems,
    page,
    totalPages,
    setPage,
    isLoading,
    sucursalNombre,
    sort,
    onSortChange,
    search,
    onSearchChange,
    filters,
    onFilterChange,
    filterOptions,
  } = useListaPrecios();

  const [formatoExportacion, setFormatoExportacion] = useState<'Excel' | 'PDF' | null>(null);
  const [columnasPdf, setColumnasPdf] = usePersistedState<string[]>(
    EXPORT_COLUMNS_STORAGE_KEYS.PDF,
    DEFAULT_EXPORT_COLUMN_KEYS,
  );
  const [columnasExcel, setColumnasExcel] = usePersistedState<string[]>(
    EXPORT_COLUMNS_STORAGE_KEYS.Excel,
    DEFAULT_EXPORT_COLUMN_KEYS,
  );
  const { comprobar, ocupado, dialogo } = useExportacionCotizacion();
  const filtrosActuales = JSON.stringify([search, filters, sort]);
  const vistaActual = useRef({ sucursalId, regionId, contexto, items, precios, regionNombre, sucursalNombre, puedeExportar, filtros: filtrosActuales });
  useEffect(() => {
    vistaActual.current = { sucursalId, regionId, contexto, items, precios, regionNombre, sucursalNombre, puedeExportar, filtros: filtrosActuales };
    return () => { vistaActual.current.puedeExportar = false; };
  }, [sucursalId, regionId, contexto, items, precios, regionNombre, sucursalNombre, puedeExportar, filtrosActuales]);
  const exportacionAbierta = useRef<{
    formato: 'Excel' | 'PDF';
    sucursalId: string;
    regionId: string;
    contexto: typeof contexto;
    items: typeof items;
    precios: typeof precios;
    regionNombre: typeof regionNombre;
    sucursalNombre: string;
    filtros: string;
  } | null>(null);

  const vistaCapturadaVigente = (captura: NonNullable<typeof exportacionAbierta.current>) => {
    const actual = vistaActual.current;
    return actual.puedeExportar && actual.sucursalId === captura.sucursalId && actual.regionId === captura.regionId &&
      actual.contexto === captura.contexto && actual.items === captura.items && actual.precios === captura.precios &&
      actual.regionNombre === captura.regionNombre && actual.sucursalNombre === captura.sucursalNombre && actual.filtros === captura.filtros;
  };

  const abrirExportacion = (formato: 'Excel' | 'PDF') => {
    if (!puedeExportar || isLoading || ocupado || !contexto) return;
    exportacionAbierta.current = { formato, sucursalId, regionId, contexto, items, precios, regionNombre, sucursalNombre, filtros: filtrosActuales };
    setFormatoExportacion(formato);
  };

  const handleConfirmExport = (selectedKeys: string[]) => {
    const captura = exportacionAbierta.current;
    if (!captura) return;
    if (captura.formato === 'PDF') setColumnasPdf(selectedKeys);
    else setColumnasExcel(selectedKeys);
    setFormatoExportacion(null);
    exportacionAbierta.current = null;
    if (!vistaCapturadaVigente(captura)) return;
    const conImagenes = captura.formato === 'PDF' && selectedKeys.includes(COLUMNA_IMAGEN_PDF);
    void comprobar({
      contexto: captura.contexto,
      conservar: async () => {
        if (!vistaCapturadaVigente(captura)) throw new Error('La selección, los filtros o los precios cambiaron antes de exportar.');
        const miniaturas = conImagenes ? await cargarMiniaturasPdf(captura.items) : undefined;
        if (conImagenes && !vistaCapturadaVigente(captura)) throw new Error('La selección, los filtros o los precios cambiaron durante la descarga de imágenes.');
        await revalidarAcceso();
        if (!vistaCapturadaVigente(captura)) throw new Error('La selección, los filtros o los precios cambiaron durante la comprobación.');
        if (captura.formato === 'PDF') {
          exportarListaPreciosPdf(captura.items, selectedKeys, captura.sucursalNombre, getSubtipoNombre, captura.contexto, captura.precios, captura.regionNombre, miniaturas, getCategoriaNombre);
        } else {
          exportarListaPreciosExcel(captura.items, selectedKeys, captura.sucursalNombre, getSubtipoNombre, captura.contexto, captura.precios, captura.regionNombre, getCategoriaNombre);
        }
      },
      actualizar: async () => {
        if (!vistaCapturadaVigente(captura)) throw new Error('La selección, los filtros o los precios cambiaron antes de actualizar la lista.');
        const nuevos = await actualizarSeleccion();
        const despues = vistaActual.current;
        if (despues.sucursalId !== captura.sucursalId || despues.regionId !== captura.regionId ||
          despues.filtros !== captura.filtros || nuevos.sucursalId !== captura.sucursalId || nuevos.regionId !== captura.regionId) {
          throw new Error('La selección cambió durante la actualización de la lista.');
        }
        const miniaturas = conImagenes ? await cargarMiniaturasPdf(nuevos.items) : undefined;
        if (conImagenes) {
          await revalidarAcceso();
          const actual = vistaActual.current;
          if (!actual.puedeExportar || actual.sucursalId !== captura.sucursalId || actual.regionId !== captura.regionId ||
            actual.filtros !== captura.filtros || actual.contexto !== nuevos.contexto || actual.precios !== nuevos.precios) {
            throw new Error('La selección, los filtros o los precios cambiaron durante la descarga de imágenes.');
          }
        }
        const regionFinal = nuevos.regionNombre ?? captura.regionNombre;
        if (captura.formato === 'PDF') {
          exportarListaPreciosPdf(nuevos.items, selectedKeys, nuevos.sucursalNombre, getSubtipoNombre, nuevos.contexto, nuevos.precios, regionFinal, miniaturas, getCategoriaNombre);
        } else {
          exportarListaPreciosExcel(nuevos.items, selectedKeys, nuevos.sucursalNombre, getSubtipoNombre, nuevos.contexto, nuevos.precios, regionFinal, getCategoriaNombre);
        }
      },
    });
  };

  const columns: TableColumn<StockItem>[] = [
    {
      key: 'nombre',
      header: 'Producto',
      render: (item) => (
        <CeldaProducto nombre={item.nombre} imagenUrl={item.imagenUrl} secundarios={[item.codigo, item.marca, item.modelo]} />
      ),
      sortable: true,
    },
    {
      key: 'categoria',
      header: 'Categoría',
      render: (item) => {
        const categoria = getCategoriaNombre(item.subtipoId);
        return <ChipClasificacion texto={categoria ?? 'Sin categoría'} vacio={!categoria} />;
      },
      sortable: true,
    },
    {
      key: 'subtipo',
      header: 'Subcategoría',
      render: (item) => <ChipClasificacion texto={getSubtipoNombre(item.subtipoId)} vacio={!item.subtipoId} />,
      sortable: true,
    },
    {
      key: 'precioArs',
      header: 'Precio',
      align: 'right',
      render: (item) => {
        const conDescuento = (precios.get(item.id)?.descuentoTotalPorcentaje ?? 0) > 0;
        return (
          <span className={conDescuento ? styles.precioTachado : styles.precioLista}>
            {formatARS(item.precioVentaArs)}
          </span>
        );
      },
      sortable: true,
    },
    {
      key: 'descuento',
      header: 'Descuento',
      align: 'right',
      render: (item) => {
        const precio = precios.get(item.id);
        if (!precio || !(precio.descuentoTotalPorcentaje > 0)) return <span className={styles.sinDescuento}>{formatPorcentaje(0)}</span>;
        const ajustado = precio.noAlcanzaMargen && Number(precio.precioListaArs) > 0;
        const aportes = ordenarAportes(precio.descuentosAportes);
        const segunda = ajustado ? (
          <Tooltip
            content={`Con los descuentos quedaba en ${formatARS(precio.precioSinTope)}. Se cobra el mínimo para no perder margen: ${formatARS(precio.precioMinimo)}.`}
          >
            <span className={styles.ajustado}>
              Ajustado al precio mínimo
            </span>
          </Tooltip>
        ) : aportes.length > 0 ? (
          <Tooltip
            contenido={
              <ul className={styles.nivelesTooltip}>
                {aportes.map((aporte, i) => (
                  <li key={i}>
                    <span>{nombreNivel(aporte.nivel)}</span>
                    <span className={styles.nivelPorcentaje}>{formatPorcentaje(aporte.porcentaje)}</span>
                  </li>
                ))}
              </ul>
            }
          >
            <span className={styles.porcentajes}>{porcentajesDescuento(aportes)}</span>
          </Tooltip>
        ) : null;
        return (
          <div className={styles.descuentoCelda}>
            <CeldaTexto
              principal={<span className={styles.descuento}>{formatPorcentaje(precio.descuentoTotalPorcentaje)}</span>}
              secundarias={segunda ? [segunda] : []}
            />
          </div>
        );
      },
      sortable: true,
    },
    {
      key: 'precioFinalArs',
      header: 'Precio final',
      align: 'right',
      render: (item) => {
        const precio = precios.get(item.id);
        return (
          <CeldaPrecioCompacta
            ars={precio?.precioFinalArs ?? null}
            usd={precio?.precioFinalUsd ?? null}
          />
        );
      },
      sortable: true,
    },
    {
      key: 'margen',
      header: 'Margen',
      align: 'right',
      render: (item) => {
        const precio = precios.get(item.id);
        return (
          <CeldaMargen
            precioArs={precio?.precioFinalArs ?? item.precio?.ars ?? item.precioVentaArs}
            precioUsd={precio ? precio.precioFinalUsd : (item.precio?.usd ?? item.precioVentaUsd)}
            costoArs={item.costo ? item.costo.ars : (precio?.costoReposicion ?? item.costoReposicion)}
            costoUsd={item.costo?.usd}
          />
        );
      },
      sortable: true,
    },
    {
      key: 'iva',
      header: 'IVA',
      render: (item) => <span className={styles.ivaTag}>{formatPorcentaje(item.iva)}</span>,
      sortable: true,
      align: 'right',
      width: '1%',
    },
    {
      key: 'acciones',
      header: 'Acciones',
      align: 'center',
      width: '1%',
      render: (item) => (
        <ActionMenu
          label={`Acciones de ${item.nombre}`}
          items={[
            { label: 'Configuración', icon: <Package size={16} />, onSelect: () => router.push(`/productos/${item.productoId}/editar`) },
            { label: `Stock en ${sucursalNombre}`, icon: <Warehouse size={16} />, onSelect: () => router.push(`/stock/${item.id}/editar`) },
          ]}
        />
      ),
    },
  ];

  const canExport = puedeExportar && !isLoading && !ocupado;

  return (
    <Card
      title="Lista de Precios"
      actions={
        <div className={styles.exportActions}>
        <Button
          variant="primary"
          className={styles.exportBtn}
          onClick={() => abrirExportacion('Excel')}
          disabled={!canExport}
          title={!sucursalId ? 'Seleccioná una sucursal primero' : !items.length ? 'No hay productos habilitados' : 'Exportar lista a Excel'}
        >
          <FileSpreadsheet size={16} />
          Exportar Excel
        </Button>
        <Button
          variant="primary"
          className={styles.exportBtn}
          onClick={() => abrirExportacion('PDF')}
          disabled={!canExport}
          title="Exportar lista a PDF"
        >
          <FileDown size={16} />
          Exportar PDF
        </Button>
        </div>
      }
    >
      <div className={styles.toolbar}>
        <FilterBar
          search={search}
          onSearchChange={onSearchChange}
          searchPlaceholder="Buscar por código o nombre..."
          fields={FILTER_FIELDS}
          filters={filters}
          onFilterChange={onFilterChange}
          filterOptions={filterOptions}
          loading={isLoading}
        >
          <div className={styles.sucursalFilter}>
            <Combobox
              icon={<Building2 size={15} />}
              options={filterOptions.sucursal ?? sucursalOptions}
              value={sucursalId}
              onChange={(value) => onFilterChange('sucursal', value)}
              placeholder="Sucursal"
              loading={isLoading}
            />
          </div>
          <div className={styles.regionFilter}>
            <Combobox
              icon={<MapPin size={15} />}
              options={filterOptions.region ?? regionOptions}
              value={regionId}
              onChange={(value) => onFilterChange('region', value)}
              placeholder={!sucursalId ? 'Región' : ((regionesDisponibles === 0 || regionOptions.length <= 1) && !cargandoRegiones ? 'Sin regiones' : 'Región')}
              loading={cargandoRegiones || isLoading}
              disabled={!sucursalId || ((regionesDisponibles === 0 || regionOptions.length <= 1) && !cargandoRegiones)}
            />
          </div>
        </FilterBar>
      </div>

      <ContextoPrecios contexto={contexto} legado={items.some(item => item.precio?.estado === 'LEGADO_PENDIENTE_REVISION')} />
      {dialogo}
      {isLoading ? (
        <p className={styles.loadingText}>Cargando lista de precios…</p>
      ) : error ? (
        <div className={styles.emptyState} role="alert">
          <p className={styles.emptyStateTitle}>No se pudo preparar la lista de precios</p>
          <p className={styles.emptyStateHint}>{error}</p>
          <Button variant="secondary" onClick={reintentar} disabled={!sucursalId || !sucursalOptions.some((sucursal) => sucursal.value === sucursalId)}>
            Reintentar
          </Button>
        </div>
      ) : !sucursalId ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyStateTitle}>Seleccioná una sucursal</p>
          <p className={styles.emptyStateHint}>
            Elegí una sucursal para ver sus productos habilitados con precios.
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyStateTitle}>No hay productos disponibles</p>
          <p className={styles.emptyStateHint}>
            No se encontraron productos activos con stock para los filtros seleccionados.
          </p>
        </div>
      ) : (
        <>
          <Table
            columns={columns}
            data={pageItems}
            getRowKey={(item) => item.id}
            emptyMessage="No se encontraron productos."
            sort={sort}
            onSortChange={onSortChange}
            stickyHeader
            ajustarAncho
          />
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}

      {formatoExportacion && (
        <ExportarColumnasModal
          title={`Exportar a ${formatoExportacion}`}
          columnas={formatoExportacion === 'PDF' ? PDF_EXPORT_COLUMNS : EXPORT_COLUMNS}
          seleccionInicial={
            Array.isArray(formatoExportacion === 'PDF' ? columnasPdf : columnasExcel)
              ? (formatoExportacion === 'PDF' ? columnasPdf : columnasExcel)
              : DEFAULT_EXPORT_COLUMN_KEYS
          }
          seleccionPorDefecto={DEFAULT_EXPORT_COLUMN_KEYS}
          onClose={() => { setFormatoExportacion(null); exportacionAbierta.current = null; }}
          onConfirm={handleConfirmExport}
        />
      )}
    </Card>
  );
}
