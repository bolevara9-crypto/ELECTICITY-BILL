const KEYS = { tariffs: 'current.tariffs.v1', history: 'current.history.v1' };
export function read(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
  catch { return fallback; }
}
export function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
export const loadTariffs = () => read(KEYS.tariffs, null);
export const saveTariffs = value => write(KEYS.tariffs, value);
export const loadHistory = () => read(KEYS.history, []);
export const saveHistory = value => write(KEYS.history, value);
export const storageKeys = KEYS;
