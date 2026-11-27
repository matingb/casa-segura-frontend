export function formatFecha(isoString: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Buenos_Aires',
  }).format(date);
}

export function formatMonto(monto: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(monto);
}

export function formatARS(value: number | string | null | undefined): string {
  return value == null ? '—' : formatMonto(Number(value));
}

export function formatUSD(value: number | string | null | undefined, conCodigo = false): string {
  if (value == null) return '—';
  const formatter = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
  if (!conCodigo) return formatter.format(Number(value));
  return formatter.formatToParts(Number(value))
    .map((parte) => parte.type === 'currency' ? 'USD $' : parte.value)
    .join('');
}

export function formatPrecio(moneda: 'ARS' | 'USD', value: number | string | null | undefined): string {
  return moneda === 'USD' ? formatUSD(value) : formatARS(value);
}

export function formatPorcentaje(valor: number | string, minimoDecimales = 0): string {
  return `${new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: minimoDecimales,
    maximumFractionDigits: 2,
  }).format(Number(valor))}%`;
}

export function formatMedida(value: number | undefined | null, unidad: string): string {
  return value != null && Number(value) !== 0 ? `${Number(value).toFixed(2)} ${unidad}` : '—';
}

export function parseNum(raw: FormDataEntryValue | null, decimals = 2): number | null {
  if (!raw || raw === '') return null;
  const factor = Math.pow(10, decimals);
  return Math.round(Number(raw) * factor) / factor;
}
