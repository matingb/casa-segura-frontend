export interface PersistenceAdapter {
  get: <T>(key: string) => Promise<T | null> | T | null;
  set: <T>(key: string, value: T) => Promise<void> | void;
  remove?: (key: string) => Promise<void> | void;
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export const localStorageAdapter: PersistenceAdapter = {
  get<T>(key: string): T | null {
    if (!isBrowser()) return null;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  set<T>(key: string, value: T): void {
    if (!isBrowser()) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignora errores de cuota o modos de navegación sin almacenamiento disponible.
    }
  },

  remove(key: string): void {
    if (!isBrowser()) return;
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignora errores de almacenamiento.
    }
  },
};

/**
 * Adaptador por defecto para persistir preferencias del usuario.
 * Cambiar este export permite migrar de localStorage a base de datos u otro mecanismo
 * sin modificar los componentes consumidores.
 */
export const defaultPersistenceAdapter: PersistenceAdapter = localStorageAdapter;
