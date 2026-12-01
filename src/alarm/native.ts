import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

export type AlarmStatus = {
  supported: boolean;
  exactAlarm: boolean;
  fullScreenIntent: boolean;
};

export type PendingAlarm = {
  id: string;
  at: number;
  medicationId: string;
  scheduledAt: string;
  title: string;
  body: string;
};

type AlarmNativeModule = {
  schedule(options: Record<string, unknown>): Promise<void>;
  cancel(id: string): Promise<void>;
  cancelForDose(medicationId: string, scheduledAt: string): Promise<void>;
  cancelAll(): Promise<void>;
  stop(): Promise<void>;
  scheduleTest(delaySeconds: number, durationSeconds: number): Promise<void>;
  getPending(): PendingAlarm[];
  getStatus(): AlarmStatus;
  openFullScreenIntentSettings(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
};

/** null на iOS, web и в обычном Expo Go без нативной сборки. */
export const alarmModule: AlarmNativeModule | null =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<AlarmNativeModule>('Alarm')
    : null;
