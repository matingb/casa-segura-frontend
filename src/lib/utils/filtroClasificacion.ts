import { FilterField, parseMultiFilterValue } from '../../components/ui/FilterBar/FilterBar';
import { ComboboxOption } from '../../components/ui/Combobox/Combobox';

export const CLASIFICACION_FILTER_FIELDS: FilterField[] = [
  { key: 'categoria', label: 'Categoría', type: 'multiselect', placeholder: 'Todas' },
  { key: 'subtipo', label: 'Subcategoría', type: 'multiselect', placeholder: 'Todas' },
];

/** Construye opciones ordenadas de Categoría y Subcategoría; las subcategorías se restringen a las categorías elegidas. */
export function construirOpcionesClasificacion<T>(
  items: readonly T[],
  categoriasSeleccionadas: readonly string[],
  getCategoria: (item: T) => string,
  getSubtipo: (item: T) => string
): { categoria: ComboboxOption[]; subtipo: ComboboxOption[] } {
  const categorias = Array.from(new Set(items.map((item) => getCategoria(item).trim()).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value, label: value }));

  const baseSubtipos =
    categoriasSeleccionadas.length > 0
      ? items.filter((item) => categoriasSeleccionadas.includes(getCategoria(item).trim()))
      : items;

  const subtipo = Array.from(new Set(baseSubtipos.map((item) => getSubtipo(item).trim()).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value, label: value }));

  return { categoria: categorias, subtipo };
}

/** Filtra las subcategorías seleccionadas para conservar solo las pertenecientes a las categorías activas. */
export function filtrarSubtiposPorCategorias<T>(
  items: readonly T[],
  categoriasSeleccionadas: readonly string[],
  subtiposSeleccionados: readonly string[],
  getCategoria: (item: T) => string,
  getSubtipo: (item: T) => string
): string[] {
  if (categoriasSeleccionadas.length === 0 || subtiposSeleccionados.length === 0) {
    return [...subtiposSeleccionados];
  }
  const subtiposValidos = new Set(
    items
      .filter((item) => categoriasSeleccionadas.includes(getCategoria(item).trim()))
      .map((item) => getSubtipo(item).trim())
      .filter(Boolean)
  );
  return subtiposSeleccionados.filter((s) => subtiposValidos.has(s));
}

/** Verifica si un valor coincide con un filtro multiselect serializado (vacío = sin filtro). */
export function coincideFiltroClasificacion(valor: string, rawFiltro: string): boolean {
  if (!rawFiltro) return true;
  const seleccion = parseMultiFilterValue(rawFiltro);
  return seleccion.length === 0 || seleccion.includes(valor.trim());
}
