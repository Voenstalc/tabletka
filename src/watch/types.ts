export type WatchDoseStatus = 'planned' | 'taken' | 'skipped' | 'missed';

export type WatchWard = {
  linkId: number;
  email: string;
  since: string;
  profileName: string;
  updatedAt: string | null;
};

export type WatchWatcher = {
  linkId: number;
  email: string;
  since: string;
};

export type WatchDose = {
  medicationId: string;
  medicationName: string;
  profileName: string;
  scheduledAt: string;
  status: WatchDoseStatus;
  updatedAt: string;
};

export type WatchInvite = {
  code: string;
  expiresAt: string;
};

export type WatchState = {
  email: string;
  wards: WatchWard[];
  watchers: WatchWatcher[];
};
