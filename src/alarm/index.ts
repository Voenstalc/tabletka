import type { Medication, Settings } from '@/types';
import { alarmModule, type AlarmStatus, type PendingAlarm } from '@/alarm/native';
import { buildDoseAlarm, type DoseAlarmInput } from '@/alarm/plan';

export { ALARM_DURATION_SECONDS, alarmIdFor, buildDoseAlarm } from '@/alarm/plan';
export type { DoseAlarmRequest } from '@/alarm/plan';
export type { AlarmStatus, PendingAlarm } from '@/alarm/native';

export const isAlarmAvailable = alarmModule !== null;

/**
 * Ставит нативный будильник на дозу. Возвращает false, если нативного модуля
 * нет или он не смог запланировать сигнал, — тогда вызывающий код откатывается
 * на обычное уведомление.
 */
export async function scheduleDoseAlarm(
  med: Medication,
  input: DoseAlarmInput,
  settings: Settings
): Promise<boolean> {
  if (!alarmModule) return false;
  try {
    await alarmModule.schedule(buildDoseAlarm(med, input, settings));
    return true;
  } catch {
    return false;
  }
}

export async function cancelDoseAlarm(
  medicationId: string,
  scheduledAt: Date | string
): Promise<void> {
  if (!alarmModule) return;
  const iso = typeof scheduledAt === 'string' ? scheduledAt : scheduledAt.toISOString();
  await alarmModule.cancelForDose(medicationId, iso).catch(() => undefined);
}

export async function cancelAllDoseAlarms(): Promise<void> {
  if (!alarmModule) return;
  await alarmModule.cancelAll().catch(() => undefined);
}

export async function stopAlarm(): Promise<void> {
  if (!alarmModule) return;
  await alarmModule.stop().catch(() => undefined);
}

export async function scheduleTestAlarm(): Promise<boolean> {
  if (!alarmModule) return false;
  try {
    await alarmModule.scheduleTest(5, 15);
    return true;
  } catch {
    return false;
  }
}

export function getPendingAlarms(): PendingAlarm[] {
  if (!alarmModule) return [];
  try {
    return alarmModule.getPending();
  } catch {
    return [];
  }
}

export async function getAlarmStatus(): Promise<AlarmStatus | null> {
  if (!alarmModule) return null;
  try {
    return alarmModule.getStatus();
  } catch {
    return null;
  }
}

export async function openFullScreenIntentSettings(): Promise<void> {
  if (!alarmModule) return;
  await alarmModule.openFullScreenIntentSettings().catch(() => undefined);
}

export async function openExactAlarmSettings(): Promise<void> {
  if (!alarmModule) return;
  await alarmModule.openExactAlarmSettings().catch(() => undefined);
}
