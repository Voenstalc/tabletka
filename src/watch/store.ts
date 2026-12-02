import { create } from 'zustand';
import { apiRequest } from '@/watch/api';
import {
  clearSession,
  loadSession,
  saveSession,
} from '@/watch/storage';
import type {
  WatchDose,
  WatchInvite,
  WatchState,
  WatchWard,
  WatchWatcher,
} from '@/watch/types';

function message(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Не удалось выполнить действие. Попробуйте ещё раз.';
}

type WatchStore = {
  ready: boolean;
  busy: boolean;
  token: string | null;
  email: string;
  wards: WatchWard[];
  watchers: WatchWatcher[];
  invite: WatchInvite | null;
  doses: Record<number, WatchDose[]>;
  loadingDoses: number | null;

  init: () => Promise<void>;
  refresh: () => Promise<string | null>;
  login: (email: string, password: string) => Promise<string | null>;
  register: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  createInvite: () => Promise<string | null>;
  redeem: (code: string) => Promise<string | null>;
  unlink: (linkId: number) => Promise<string | null>;
  loadDoses: (linkId: number, days?: number) => Promise<string | null>;
};

export const useWatchStore = create<WatchStore>((set, get) => ({
  ready: false,
  busy: false,
  token: null,
  email: '',
  wards: [],
  watchers: [],
  invite: null,
  doses: {},
  loadingDoses: null,

  init: async () => {
    if (get().ready) return;
    const session = await loadSession();
    if (!session) {
      set({ ready: true });
      return;
    }
    set({ token: session.token, email: session.email, ready: true });
    await get().refresh();
  },

  refresh: async () => {
    const token = get().token;
    if (!token) return null;
    try {
      const data = await apiRequest<WatchState & { email: string }>(
        '/api/watch/state',
        { token }
      );
      set({
        email: data.email || get().email,
        wards: Array.isArray(data.wards) ? data.wards : [],
        watchers: Array.isArray(data.watchers) ? data.watchers : [],
      });
      return null;
    } catch (error) {
      if ((error as { status?: number }).status === 401) {
        await clearSession();
        set({ token: null, email: '', wards: [], watchers: [], doses: {} });
        return 'Сеанс истёк. Войдите снова.';
      }
      return message(error);
    }
  },

  login: async (email, password) => {
    set({ busy: true });
    try {
      const data = await apiRequest<{ token: string; email: string }>(
        '/api/watch/login',
        { method: 'POST', body: { email, password } }
      );
      await saveSession({ token: data.token, email: data.email });
      set({ token: data.token, email: data.email, invite: null });
      await get().refresh();
      return null;
    } catch (error) {
      return message(error);
    } finally {
      set({ busy: false });
    }
  },

  register: async (email, password) => {
    set({ busy: true });
    try {
      const data = await apiRequest<{ token: string; email: string }>(
        '/api/watch/register',
        { method: 'POST', body: { email, password } }
      );
      await saveSession({ token: data.token, email: data.email });
      set({ token: data.token, email: data.email, invite: null });
      await get().refresh();
      return null;
    } catch (error) {
      return message(error);
    } finally {
      set({ busy: false });
    }
  },

  logout: async () => {
    const token = get().token;
    if (token) {
      // Сервер погасит токен; неудача не должна запирать выход.
      await apiRequest('/api/watch/logout', { method: 'POST', token }).catch(
        () => undefined
      );
    }
    await clearSession();
    set({
      token: null,
      email: '',
      invite: null,
      wards: [],
      watchers: [],
      doses: {},
      loadingDoses: null,
    });
  },

  createInvite: async () => {
    const token = get().token;
    if (!token) return 'Сначала войдите в аккаунт.';
    set({ busy: true });
    try {
      const data = await apiRequest<WatchInvite>('/api/watch/invite', {
        method: 'POST',
        token,
      });
      set({ invite: { code: data.code, expiresAt: data.expiresAt } });
      return null;
    } catch (error) {
      return message(error);
    } finally {
      set({ busy: false });
    }
  },

  redeem: async (code) => {
    const token = get().token;
    if (!token) return 'Сначала войдите в аккаунт.';
    set({ busy: true });
    try {
      await apiRequest('/api/watch/redeem', {
        method: 'POST',
        token,
        body: { code },
      });
      await get().refresh();
      return null;
    } catch (error) {
      return message(error);
    } finally {
      set({ busy: false });
    }
  },

  unlink: async (linkId) => {
    const token = get().token;
    if (!token) return 'Сначала войдите в аккаунт.';
    try {
      await apiRequest('/api/watch/unlink', {
        method: 'POST',
        token,
        body: { linkId },
      });
      set({
        wards: get().wards.filter((item) => item.linkId !== linkId),
        watchers: get().watchers.filter((item) => item.linkId !== linkId),
      });
      const doses = { ...get().doses };
      delete doses[linkId];
      set({ doses });
      return null;
    } catch (error) {
      return message(error);
    }
  },

  loadDoses: async (linkId, days = 2) => {
    const token = get().token;
    if (!token) return 'Сначала войдите в аккаунт.';
    set({ loadingDoses: linkId });
    try {
      const data = await apiRequest<{ doses: WatchDose[] }>(
        `/api/watch/doses?link=${linkId}&days=${days}`,
        { token }
      );
      set({
        doses: { ...get().doses, [linkId]: Array.isArray(data.doses) ? data.doses : [] },
      });
      return null;
    } catch (error) {
      return message(error);
    } finally {
      set({ loadingDoses: null });
    }
  },
}));
