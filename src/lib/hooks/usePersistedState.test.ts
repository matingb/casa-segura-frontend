import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePersistedState } from './usePersistedState';
import { PersistenceAdapter } from '../storage/persistenceAdapter';

describe('usePersistedState', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('usa el valor por defecto cuando no hay nada guardado y persiste al actualizar', () => {
    const { result } = renderHook(() => usePersistedState('test:cols', ['codigo', 'nombre']));
    expect(result.current[0]).toEqual(['codigo', 'nombre']);

    act(() => {
      result.current[1](['codigo', 'nombre', 'marca']);
    });

    expect(result.current[0]).toEqual(['codigo', 'nombre', 'marca']);
    expect(JSON.parse(window.localStorage.getItem('test:cols') ?? 'null')).toEqual(['codigo', 'nombre', 'marca']);
  });

  it('lee un valor previamente guardado en localStorage', () => {
    window.localStorage.setItem('test:cols', JSON.stringify(['codigo', 'precioFinalArs']));

    const { result } = renderHook(() => usePersistedState('test:cols', ['codigo', 'nombre']));
    expect(result.current[0]).toEqual(['codigo', 'precioFinalArs']);
  });

  it('permite leer y guardar distintas keys de forma independiente y al cambiar de key', () => {
    window.localStorage.setItem('export:pdf', JSON.stringify(['imagen', 'codigo']));
    window.localStorage.setItem('export:excel', JSON.stringify(['codigo', 'iva']));

    const { result, rerender } = renderHook(
      ({ storageKey }) => usePersistedState<string[]>(storageKey, ['codigo']),
      { initialProps: { storageKey: 'export:pdf' } },
    );

    expect(result.current[0]).toEqual(['imagen', 'codigo']);

    rerender({ storageKey: 'export:excel' });
    expect(result.current[0]).toEqual(['codigo', 'iva']);

    act(() => {
      result.current[1]((prev) => [...prev, 'marca']);
    });

    expect(JSON.parse(window.localStorage.getItem('export:excel') ?? 'null')).toEqual(['codigo', 'iva', 'marca']);
    expect(JSON.parse(window.localStorage.getItem('export:pdf') ?? 'null')).toEqual(['imagen', 'codigo']);
  });

  it('vuelve al valor por defecto si el JSON almacenado es inválido y soporta reset', () => {
    window.localStorage.setItem('test:corrupt', '{not-valid-json');

    const { result } = renderHook(() => usePersistedState('test:corrupt', ['default']));
    expect(result.current[0]).toEqual(['default']);

    act(() => {
      result.current[1](['custom']);
    });
    expect(window.localStorage.getItem('test:corrupt')).toBe(JSON.stringify(['custom']));

    act(() => {
      result.current[2].reset();
    });
    expect(result.current[0]).toEqual(['default']);
    expect(window.localStorage.getItem('test:corrupt')).toBeNull();
  });

  it('soporta un adaptador asíncrono (ej. base de datos) sin acoplar al consumidor', async () => {
    const db = new Map<string, unknown>([['prefs:pdf', ['imagen', 'nombre']]]);
    const setSpy = vi.fn();
    const asyncAdapter: PersistenceAdapter = {
      get: async <T>(key: string) => ((db.get(key) as T | undefined) ?? null),
      set: async <T>(key: string, value: T) => {
        setSpy(key, value);
        db.set(key, value);
      },
    };

    const { result } = renderHook(() =>
      usePersistedState<string[]>('prefs:pdf', ['codigo'], { adapter: asyncAdapter }),
    );

    expect(result.current[2].isLoading).toBe(true);

    await waitFor(() => expect(result.current[2].isLoading).toBe(false));
    expect(result.current[0]).toEqual(['imagen', 'nombre']);

    act(() => {
      result.current[1](['imagen', 'nombre', 'marca']);
    });

    await waitFor(() => expect(setSpy).toHaveBeenCalledWith('prefs:pdf', ['imagen', 'nombre', 'marca']));
    expect(db.get('prefs:pdf')).toEqual(['imagen', 'nombre', 'marca']);
  });
});
