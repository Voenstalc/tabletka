import type { Medication, Settings } from '@/types';
import { formatNumber, formatTime } from '@/lib/date';

/** Сколько звонит будильник, если его не отключить. */
export const ALARM_DURATION_SECONDS = 60;

export type DoseAlarmRequest = {
  id: string;
  at: number;
  medicationId: string;
  scheduledAt: string;
  title: string;
  body: string;
  sound: boolean;
  vibrate: boolean;
  durationSeconds: number;
  snoozeMinutes: number;
};

export function alarmIdFor(
  medicationId: string,
  scheduledAt: Date | string,
  suffix = ''
): string {
  const iso = typeof scheduledAt === 'string' ? scheduledAt : scheduledAt.toISOString();
  return suffix ? `${medicationId}|${iso}|${suffix}` : `${medicationId}|${iso}`;
}

export type DoseAlarmInput = {
  /** Когда звонить. */
  at: Date;
  /** Исходное время приёма — по нему доза сопоставляется с историей. */
  scheduledAt: Date;
  repeat?: boolean;
  snooze?: boolean;
};

/**
 * Собирает запрос к нативному будильнику. Повтор и отложенный сигнал получают
 * отдельный id, но сохраняют исходное время приёма: так «Принял» находит дозу.
 */
export function buildDoseAlarm(
  med: Medication,
  input: DoseAlarmInput,
  settings: Settings
): DoseAlarmRequest {
  const scheduledIso = input.scheduledAt.toISOString();
  const suffix = input.repeat
    ? 'repeat'
    : input.snooze
      ? `snooze${input.at.getTime()}`
      : '';
  const doseLabel = `${formatNumber(med.dose)} ${med.unit}${
    med.dosage ? ` · ${med.dosage}` : ''
  }`;
  return {
    id: alarmIdFor(med.id, scheduledIso, suffix),
    at: input.at.getTime(),
    medicationId: med.id,
    scheduledAt: scheduledIso,
    title: input.repeat ? `Напоминание: ${med.name}` : `Пора принять ${med.name}`,
    body: `${doseLabel} — ${formatTime(input.scheduledAt)}`,
    sound: settings.soundEnabled,
    vibrate: settings.vibrationEnabled,
    durationSeconds: ALARM_DURATION_SECONDS,
    snoozeMinutes: settings.snoozeMinutes,
  };
}
