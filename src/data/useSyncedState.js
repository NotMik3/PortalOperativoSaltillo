import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import { store } from './syncStore';

/**
 * Como useState, pero persistente y (opcionalmente) compartido entre dispositivos.
 *  key       clave (la misma que usaba localStorage)
 *  fallback  valor por defecto (debe ser una constante estable, definida fuera del componente)
 *  options   { shared = true, codec = 'json' | 'string' | 'bool', normalize(raw) -> valor válido }
 */
export function useSyncedState(key, fallback, options = {}) {
  const { shared = true, codec = 'json', normalize } = options;
  const normalizeRef = useRef(normalize);
  normalizeRef.current = normalize;
  const fallbackRef = useRef(fallback);

  store.declareKey(key, { shared, codec });

  const subscribe = useCallback((fn) => store.subscribe(key, fn), [key]);
  const getSnapshot = useCallback(() => store.getRaw(key), [key]);
  const rawValue = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const resolve = useCallback((r) => {
    if (r === undefined || r === null) return fallbackRef.current;
    const n = normalizeRef.current;
    if (!n) return r;
    try { return n(r); } catch { return fallbackRef.current; }
  }, []);

  const value = useMemo(() => resolve(rawValue), [rawValue, resolve]);

  const setValue = useCallback((updater) => {
    const current = resolve(store.getRaw(key));
    const next = typeof updater === 'function' ? updater(current) : updater;
    if (Object.is(next, current)) return; // igual que useState: sin cambios, sin escritura
    store.setRaw(key, next);
  }, [key, resolve]);

  return [value, setValue];
}
