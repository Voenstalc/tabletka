/**
 * Адрес сервера наблюдения. В сборке можно переопределить переменной
 * EXPO_PUBLIC_WATCH_API (например, на локальный Flask при разработке).
 */
export const WATCH_API_BASE = (
  process.env.EXPO_PUBLIC_WATCH_API || 'https://voenstalcsprojects.ru'
).replace(/\/+$/, '');

export const WATCH_API_TIMEOUT_MS = 20000;
