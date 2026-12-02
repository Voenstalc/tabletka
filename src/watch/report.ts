import { addDays, startOfDay } from 'date-fns';
import type { DoseEvent, Medication } from '@/types';
import { buildDoseItems } from '@/lib/stats';
import type { WatchDoseStatus } from '@/watch/types';

export const REPORT_DAYS = 7;
export const MAX_REPORT_DOSES = 200;

export type ReportDose = {
  medicationId: string;
  medicationName: string;
  profileName: string;
  scheduledAt: string;
  status: WatchDoseStatus;
  updatedAt: string;
};

/**
 * Что уходит на сервер: только названия, время и статус приёмов за последнюю
 * неделю. Расписание, остатки и заметки остаются на телефоне.
 */
export function buildReportDoses(
  meds: Medication[],
  events: DoseEvent[],
  profileName: string,
  now: number = Date.now(),
  days: number = REPORT_DAYS
): ReportDose[] {
  const today = startOfDay(new Date(now));
  const from = addDays(today, -(Math.max(1, days) - 1));
  const to = addDays(today, 1);
  const updatedAt = new Date(now).toISOString();
  return buildDoseItems(meds, events, from, to, now)
    .slice(-MAX_REPORT_DOSES)
    .map((item) => ({
      medicationId: item.medicationId,
      medicationName: item.medicationName,
      profileName,
      scheduledAt: item.scheduledAt.toISOString(),
      status: item.status,
      updatedAt,
    }));
}
