import { describe, expect, it } from 'vitest';
import { formatHace } from './formatters';

describe('formatHace', () => {
  const ahora = new Date('2026-12-08T15:00:00-03:00');

  it('cuenta días calendario de Argentina, no bloques de 24 horas', () => {
    expect(formatHace('2026-12-08T09:00:00-03:00', ahora)).toBe('hoy');
    // 23:30 del día anterior en Argentina es "ayer" aunque pasaron menos de 24 h.
    expect(formatHace('2026-12-07T23:30:00-03:00', ahora)).toBe('ayer');
    // 01:00 UTC del 8 sigue siendo el 7 en Argentina.
    expect(formatHace('2026-12-08T01:00:00Z', ahora)).toBe('ayer');
  });

  it('pasa de días a meses a partir de los 60 días', () => {
    expect(formatHace('2026-11-26T10:00:00-03:00', ahora)).toBe('hace 12 días');
    expect(formatHace('2026-10-10T10:00:00-03:00', ahora)).toBe('hace 59 días');
    expect(formatHace('2026-09-01T10:00:00-03:00', ahora)).toBe('hace 3 meses');
  });

  it('devuelve "hoy" para fechas futuras y una raya si la fecha no es válida', () => {
    expect(formatHace('2026-12-10T10:00:00-03:00', ahora)).toBe('hoy');
    expect(formatHace('', ahora)).toBe('—');
    expect(formatHace('no-es-fecha', ahora)).toBe('—');
  });
});
