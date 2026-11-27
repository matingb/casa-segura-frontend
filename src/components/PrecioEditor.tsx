'use client';
import { KeyboardEvent, useId } from 'react';
import Link from 'next/link';
import Input from './ui/Input/Input';
import Select from './ui/Select/Select';
import Button from './ui/Button/Button';
import { useCotizacion } from '../context/CotizacionContext';
import { PrecioEdicion, resolverPrecioVista } from '../lib/utils/precio';
import { ContextoMonetario, Moneda, PrecioResuelto } from '../lib/types/Moneda';
import { formatARS, formatFecha, formatPrecio, formatUSD } from '../lib/utils/formatters';
import styles from './PrecioEditor.module.css';

export function textoCotizacion(contexto: ContextoMonetario | null | undefined): string | null {
  if (!contexto?.cotizacion_usd_ars) return null;
  const tasa = Number(contexto.cotizacion_usd_ars).toLocaleString('es-AR', { maximumFractionDigits: 6 });
  const origen = contexto.origen === 'SUCURSAL' ? ' · cotización propia del PDV' : ' · cotización general';
  const fecha = contexto.actualizada_at ? ` · actualizada ${formatFecha(contexto.actualizada_at)}` : '';
  return `1 USD = $ ${tasa}${origen}${fecha}`;
}

/**
 * Campos de precio con moneda de referencia ARS/USD. Se renderiza como celdas
 * del grid del formulario que lo contiene: importe + moneda y el equivalente
 * calculado. Los avisos (precio heredado, cambio de cotización) ocupan una
 * fila completa solo cuando aparecen.
 */
export default function PrecioEditor({ value, onChange, original, heredado, porDefecto, label = 'Precio', tipo = 'precio', tabIndex, onKeyDown, contextoActual, recargarContexto, compacto = false, disabled = false, placeholder }: {
  value: PrecioEdicion; onChange: (value: PrecioEdicion) => void; original?: PrecioResuelto;
  heredado?: { ars: string | null; usd: string | null };
  /**
   * Precio que rige si el campo queda vacío (ej.: el base del producto para el
   * stock). Se muestra como placeholder y se aclara debajo. `precio` undefined:
   * todavía no se sabe cuál es; null o sin importe: no hay precio cargado.
   */
  porDefecto?: { etiqueta: string; precio?: PrecioResuelto | null };
  label?: string;
  /** Un costo en ARS no depende del dólar: no pide confirmar la cotización. */
  tipo?: 'precio' | 'costo';
  /** Contexto de PDV para editores de stock; omitido usa el contexto general. */
  contextoActual?: ContextoMonetario | null;
  recargarContexto?: () => Promise<ContextoMonetario | null>;
  compacto?: boolean;
  disabled?: boolean;
  placeholder?: string;
  tabIndex?: number; onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}) {
  const id = useId();
  const { datos, error, recargar } = useCotizacion();
  const vigente = contextoActual === undefined ? datos : contextoActual;
  const errorContexto = contextoActual === undefined ? error : null;
  const actualizarContexto = recargarContexto ?? recargar;
  const dependeDelDolar = tipo === 'precio' || value.moneda === 'USD';
  // Un borrador que depende del dólar conserva la cotización con la que se cargó.
  const contexto = value.cambiado && dependeDelDolar ? value.contexto : vigente ?? value.contexto;
  const precio = resolverPrecioVista(value.moneda, value.importe || null, contexto);
  const conflicto = dependeDelDolar && value.cambiado && value.contexto?.cotizacion_version !== vigente?.cotizacion_version;
  const legado = original?.estado === 'LEGADO_PENDIENTE_REVISION';
  const otra: Moneda = value.moneda === 'ARS' ? 'USD' : 'ARS';
  const equivalente = otra === 'ARS' ? precio.ars : precio.usd;
  const cotizacion = textoCotizacion(contexto);
  const importePorDefecto = porDefecto?.precio?.importe_referencia ?? null;
  const textoPorDefecto = importePorDefecto != null ? formatPrecio(porDefecto!.precio!.moneda_referencia, importePorDefecto) : null;

  const cambiar = (importe: string) => onChange({ ...value, importe, contexto: value.cambiado ? value.contexto : vigente ?? value.contexto, cambiado: true });
  const cambiarMoneda = (moneda: Moneda) => {
    const key = moneda === 'ARS' ? 'ars' : 'usd';
    const importe = legado && heredado?.[key] != null ? heredado[key]! : precio[key] ?? value.importe;
    onChange({ moneda, importe, contexto, cambiado: true });
  };

  return <>
    <div className={styles.celda}>
      <div className={compacto ? styles.conMonedaCompacta : styles.conMoneda}>
        <Input
          id={`${id}-importe`}
          label={label}
          type="number"
          min="0"
          step={value.moneda === 'ARS' ? '0.01' : '0.0001'}
          value={value.importe}
          onChange={e => cambiar(e.target.value)}
          placeholder={placeholder ?? textoPorDefecto ?? (tipo === 'costo' ? 'Sin costo' : 'Sin precio')}
          disabled={disabled}
          tabIndex={tabIndex}
          onKeyDown={onKeyDown}
        />
        <Select
          id={`${id}-moneda`}
          label={compacto ? undefined : 'Moneda'}
          aria-label={compacto ? `Moneda de ${label.toLowerCase()}` : undefined}
          value={value.moneda}
          disabled={disabled || (!contexto?.cotizacion_usd_ars && value.importe !== '' && !legado)}
          onChange={e => cambiarMoneda(e.target.value as Moneda)}
          tabIndex={tabIndex}
        >
          <option value="ARS">ARS</option>
          <option value="USD">USD</option>
        </Select>
      </div>
      {porDefecto && <p className={styles.ayuda}>
        {textoPorDefecto
          ? `Si lo dejás vacío, se usa ${porDefecto.etiqueta}: ${textoPorDefecto}.`
          : porDefecto.precio === undefined
          ? `Si lo dejás vacío, se usa ${porDefecto.etiqueta}.`
          : `Si lo dejás vacío, se usa ${porDefecto.etiqueta}, que hoy no tiene precio cargado.`}
      </p>}
    </div>

    {compacto ? (
      value.importe !== '' && (
        <p className={styles.ayuda}>
          {equivalente != null ? `${otra} ${formatPrecio(otra, equivalente)}` : 'Sin cotización'}
        </p>
      )
    ) : <div className={styles.celda}>
      <Input
        id={`${id}-equivalente`}
        label={`Equivalente ${otra}`}
        value={equivalente != null ? formatPrecio(otra, equivalente) : value.importe !== '' ? 'Sin cotización' : ''}
        placeholder="—"
        readOnly
        tabIndex={-1}
        className={styles.calculado}
      />
      <p className={styles.ayuda}>
        {cotizacion ?? 'Configurá el valor del dólar para calcular el equivalente.'}
        {' · '}<Link href={contexto?.origen === 'SUCURSAL' ? '/configuracion?tab=sucursales' : '/configuracion?tab=cotizacion'}>{cotizacion ? 'Cambiar' : 'Configurar'}</Link>
      </p>
    </div>}

    {legado && <div className={styles.aviso}>
      <span>Precio heredado pendiente de revisión. Original: ARS {formatARS(heredado?.ars)} · USD {formatUSD(heredado?.usd)}. Elegí la moneda de referencia y revisá el equivalente antes de guardar.</span>
      {!value.cambiado && <Button type="button" variant="secondary" onClick={() => cambiar(value.importe)}>Confirmar referencia {value.moneda}</Button>}
    </div>}
    {conflicto && (!compacto || value.importe !== '') && <div className={styles.aviso} role="alert">
      <span>{compacto
        ? 'Revisá el importe con la cotización del punto de venta.'
        : 'Cambió la cotización. Tus datos se conservaron; revisá el equivalente antes de guardar.'}</span>
      <Button type="button" variant="secondary" disabled={disabled || (compacto && !vigente)} tabIndex={compacto ? tabIndex : undefined}
        onClick={async () => {
          const nueva = compacto ? vigente : await actualizarContexto();
          if (nueva) onChange({ ...value, contexto: nueva });
        }}>
        {compacto ? 'Usar cotización actual' : 'Actualizar cotización y revisar'}
      </Button>
    </div>}
    {errorContexto && <p className={styles.error} role="alert">{errorContexto} Se conserva la referencia anterior.</p>}
  </>;
}
