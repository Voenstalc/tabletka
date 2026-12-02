import { useAppStore } from '@/store/appStore';
import { apiRequest } from '@/watch/api';
import { buildReportDoses, MAX_REPORT_DOSES, REPORT_DAYS } from '@/watch/report';
import { useWatchStore } from '@/watch/store';

export { buildReportDoses, MAX_REPORT_DOSES, REPORT_DAYS };
export type { ReportDose } from '@/watch/report';

/** Отправить текущую картину приёмов. Молчит, если делиться выключено. */
export async function pushToday(): Promise<number> {
  const token = useWatchStore.getState().token;
  const { settings, meds, events, activeProfile, now } = useAppStore.getState();
  if (!token || !settings.watchShareEnabled || !activeProfile) return 0;

  const doses = buildReportDoses(meds, events, activeProfile.name, now);
  if (doses.length === 0) return 0;

  const data = await apiRequest<{ saved?: number }>('/api/watch/report', {
    method: 'POST',
    token,
    body: { profileName: activeProfile.name, doses },
  });
  return data.saved ?? 0;
}
