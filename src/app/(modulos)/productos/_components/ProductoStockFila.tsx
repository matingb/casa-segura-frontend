import { X } from 'lucide-react';
import PrecioEditor from '../../../../components/PrecioEditor';
import Input from '../../../../components/ui/Input/Input';
import Select from '../../../../components/ui/Select/Select';
import { useCotizacionSucursal } from '../../../../lib/hooks/useCotizacionSucursal';
import { costoParaGuardar, precioParaGuardar, type PrecioEdicion } from '../../../../lib/utils/precio';
import styles from './ProductoForm.module.css';

const MONTO_VACIO: PrecioEdicion = { moneda: 'ARS', importe: '', contexto: null, cambiado: false };
const CAMPOS_NUMERICOS = [
  { campo: 'margenMinimo', etiqueta: 'Margen mínimo (%)', max: 999.99, step: '0.01', placeholder: '—' },
  { campo: 'descuento', etiqueta: 'Descuento (%)', max: 100, step: '0.01', placeholder: 'General' },
  { campo: 'cantidadInicial', etiqueta: 'Cantidad inicial', max: 2_147_483_647, step: '1', placeholder: '0' },
  { campo: 'stockMinimo', etiqueta: 'Stock mínimo', max: 2_147_483_647, step: '1', placeholder: '0' },
] as const;

type CampoNumerico = typeof CAMPOS_NUMERICOS[number]['campo'];
export type BorradorStockSucursal = Record<CampoNumerico, string> & {
  id: number;
  sucursalId: string;
  precio: PrecioEdicion;
  costo: PrecioEdicion;
};

export function nuevaFilaStock(id: number): BorradorStockSucursal {
  return {
    id, sucursalId: '', precio: MONTO_VACIO, costo: MONTO_VACIO,
    margenMinimo: '', descuento: '', cantidadInicial: '', stockMinimo: '',
  };
}

export function stockSucursalParaGuardar(fila: BorradorStockSucursal) {
  const precio = precioParaGuardar(fila.precio, fila.precio.contexto);
  const costo = costoParaGuardar(fila.costo, fila.costo.contexto);
  return {
    sucursal_id: fila.sucursalId,
    ...(precio != null ? { precio } : {}),
    ...(costo != null ? { costo } : {}),
    margen_minimo: fila.margenMinimo === '' ? null : Number(fila.margenMinimo),
    descuento: fila.descuento === '' ? null : Number(fila.descuento),
    cantidad_disponible: Number(fila.cantidadInicial),
    stock_minimo: Number(fila.stockMinimo),
  };
}

interface ProductoStockFilaProps {
  fila: BorradorStockSucursal;
  opciones: { id: string; nombre: string }[];
  disabled: boolean;
  onChange: (cambios: Partial<Omit<BorradorStockSucursal, 'id'>>) => void;
  onQuitar: () => void;
}

export default function ProductoStockFila({ fila, opciones, disabled, onChange, onQuitar }: ProductoStockFilaProps) {
  const { datos: cotizacion, cargando, error, recargar } = useCotizacionSucursal(fila.sucursalId);
  const opcionElegida = opciones.find(sucursal => sucursal.id === fila.sucursalId);
  const montosDeshabilitados = disabled || !opcionElegida || cargando;

  return (
    <fieldset className={styles.stockFila} aria-label={opcionElegida ? `Stock de ${opcionElegida.nombre}` : 'Stock por punto de venta'} disabled={disabled}>
      <Select
        label="Punto de venta"
        value={fila.sucursalId}
        required
        tabIndex={21}
        onChange={e => onChange({
          sucursalId: e.target.value,
          precio: fila.precio.importe ? fila.precio : MONTO_VACIO,
          costo: fila.costo.importe ? fila.costo : MONTO_VACIO,
        })}
      >
        <option value="">Seleccionar</option>
        {fila.sucursalId && !opcionElegida && <option value={fila.sucursalId}>Sucursal no disponible</option>}
        {opciones.map(sucursal => <option key={sucursal.id} value={sucursal.id}>{sucursal.nombre}</option>)}
      </Select>
      <div className={styles.stockMonto}>
        <PrecioEditor compacto label="Precio sucursal" value={fila.precio}
          placeholder="Precio base" contextoActual={cotizacion} disabled={montosDeshabilitados}
          onChange={precio => onChange({ precio })} tabIndex={21} />
      </div>
      <div className={styles.stockMonto}>
        <PrecioEditor compacto tipo="costo" label="Costo reposición" value={fila.costo}
          placeholder="Costo base" contextoActual={cotizacion} disabled={montosDeshabilitados}
          onChange={costo => onChange({ costo })} tabIndex={21} />
      </div>
      {CAMPOS_NUMERICOS.map(({ campo, etiqueta, max, step, placeholder }) => (
        <Input key={campo} label={etiqueta} type="number" min="0" max={max} step={step}
          value={fila[campo]} placeholder={placeholder} tabIndex={21}
          onChange={e => onChange({ [campo]: e.target.value })} />
      ))}
      <button type="button" className={styles.stockQuitar} tabIndex={21}
        aria-label={opcionElegida ? `Quitar ${opcionElegida.nombre}` : 'Quitar fila de stock'} onClick={onQuitar}>
        <X size={16} aria-hidden="true" />
      </button>
      {error && opcionElegida && (
        <div className={styles.stockCotizacionError} role="alert">
          {error}{' '}
          <button type="button" className={styles.linkQuitarCopia} tabIndex={21} onClick={() => void recargar()}>
            Reintentar
          </button>
        </div>
      )}
    </fieldset>
  );
}
