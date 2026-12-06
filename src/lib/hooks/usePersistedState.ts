'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultPersistenceAdapter, PersistenceAdapter } from '../storage/persistenceAdapter';

export interface UsePersistedStateOptions {
  adapter?: PersistenceAdapter;
}

export interface PersistedStateMeta {
  reset: () => void;
  isLoading: boolean;
}

function isPromiseLike<T>(value: unknown): value is PromiseLike<T> {
  return typeof value === 'object' && value !== null && typeof (value as PromiseLike<T>).then === 'function';
}

/**
 * Hook agnóstico a la key y al mecanismo de almacenamiento para leer y guardar
 * estado persistido. Por defecto usa `defaultPersistenceAdapter` (localStorage),
 * pero admite adaptadores síncronos o asíncronos (p. ej. base de datos).
 */
export function usePersistedState<T>(
  key: string | null,
  defaultValue: T,
  options?: UsePersistedStateOptions,
): [T, (next: T | ((prev: T) => T)) => void, PersistedStateMeta] {
  const adapter = options?.adapter ?? defaultPersistenceAdapter;

  const defaultValueRef = useRef(defaultValue);
  defaultValueRef.current = defaultValue;

  const [state, setState] = useState<T>(defaultValue);
  const [isLoading, setIsLoading] = useState<boolean>(key !== null);

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (key === null) {
      setState(defaultValueRef.current);
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    try {
      const result = adapter.get<T>(key);

      if (isPromiseLike<T | null>(result)) {
        setIsLoading(true);
        Promise.resolve(result)
          .then((stored) => {
            if (cancelled) return;
            setState(stored !== null && stored !== undefined ? stored : defaultValueRef.current);
            setIsLoading(false);
          })
          .catch(() => {
            if (cancelled) return;
            setState(defaultValueRef.current);
            setIsLoading(false);
          });
      } else {
        setState(result !== null && result !== undefined ? result : defaultValueRef.current);
        setIsLoading(false);
      }
    } catch {
      setState(defaultValueRef.current);
      setIsLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [key, adapter]);

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(stateRef.current) : next;
      stateRef.current = resolved;
      setState(resolved);

      if (key !== null) {
        try {
          Promise.resolve(adapter.set(key, resolved)).catch(() => {});
        } catch {
          // Ignora errores síncronos de escritura.
        }
      }
    },
    [key, adapter],
  );

  const reset = useCallback(() => {
    const fallback = defaultValueRef.current;
    stateRef.current = fallback;
    setState(fallback);

    if (key !== null && adapter.remove) {
      try {
        Promise.resolve(adapter.remove(key)).catch(() => {});
      } catch {
        // Ignora errores síncronos de borrado.
      }
    }
  }, [key, adapter]);

  return [state, setValue, { reset, isLoading }];
}
