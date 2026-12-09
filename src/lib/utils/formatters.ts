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

const DIA_AR = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'America/Buenos_Aires',
});

/** Días calendario (hora de Argentina) entre dos fechas. */
function diasCalendarioEntre(desde: Date, hasta: Date): number {
  const aUtc = (d: Date) => {
    const [y, m, dia] = DIA_AR.format(d).split('-').map(Number);
    return Date.UTC(y, m - 1, dia);
  };
  return Math.round((aUtc(hasta) - aUtc(desde)) / 86_400_000);
}

/** Antigüedad legible: "hoy", "ayer", "hace 12 días", "hace 3 meses". */
export function formatHace(isoString: string, ahora: Date = new Date()): string {
  if (!isoString) return '—';
  const fecha = new Date(isoString);
  if (Number.isNaN(fecha.getTime())) return '—';
  const dias = diasCalendarioEntre(fecha, ahora);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 60) return `hace ${dias} días`;
  return `hace ${Math.floor(dias / 30)} meses`;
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

export function formatPorcentaje(valor: number | string, minimoDecimales = 2): string {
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
