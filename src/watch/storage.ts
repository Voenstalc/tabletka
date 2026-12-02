import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'tabletka.watch.token';
const EMAIL_KEY = 'tabletka.watch.email';

export type WatchSession = {
  token: string;
  email: string;
};

/** Токен и почта — в защищённом хранилище, а не в открытой базе. */
export async function loadSession(): Promise<WatchSession | null> {
  try {
    const [token, email] = await Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      SecureStore.getItemAsync(EMAIL_KEY),
    ]);
    if (!token) return null;
    return { token, email: email ?? '' };
  } catch {
    return null;
  }
}

export async function saveSession(session: WatchSession): Promise<void> {
  await Promise.all([
    SecureStore.setItemAsync(TOKEN_KEY, session.token),
    SecureStore.setItemAsync(EMAIL_KEY, session.email),
  ]);
}

export async function clearSession(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(EMAIL_KEY),
  ]);
}
