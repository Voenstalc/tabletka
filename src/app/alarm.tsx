import { useEffect, useMemo, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AppText } from '@/components/AppText';
import { BigButton, LinkButton } from '@/components/BigButton';
import { Card } from '@/components/Card';
import { DoseCard } from '@/components/DoseCard';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { colors, spacing } from '@/constants/theme';
import { formatTime } from '@/lib/date';
import { buildDayItems } from '@/lib/stats';
import { useAppStore } from '@/store/appStore';
import { stopAlarm } from '@/alarm';

/** Сколько назад смотрим, если сигнал сработал с задержкой. */
const DUE_WINDOW_MS = 30 * 60 * 1000;

export default function AlarmScreen() {
  const ready = useAppStore((state) => state.ready);
  const meds = useAppStore((state) => state.meds);
  const events = useAppStore((state) => state.events);
  const now = useAppStore((state) => state.now);
  const settings = useAppStore((state) => state.settings);
  const takeDose = useAppStore((state) => state.takeDose);
  const skipDose = useAppStore((state) => state.skipDose);
  const snoozeDose = useAppStore((state) => state.snoozeDose);
  const tick = useAppStore((state) => state.tick);

  const params = useLocalSearchParams<{
    action?: string;
    medicationId?: string;
    scheduledAt?: string;
  }>();

  const due = useMemo(() => {
    if (!ready) return [];
    const items = buildDayItems(meds, events, new Date(now), now);
    return items.filter(
      (item) =>
        item.status === 'planned' &&
        item.scheduledAt.getTime() <= now &&
        item.scheduledAt.getTime() >= now - DUE_WINDOW_MS
    );
  }, [ready, meds, events, now]);

  const processedAction = useRef(false);

  // Кнопки в уведомлении открывают приложение сразу с действием.
  useEffect(() => {
    if (!ready || processedAction.current) return;
    const action = typeof params.action === 'string' ? params.action : '';
    if (!action) return;
    processedAction.current = true;
    const medicationId =
      typeof params.medicationId === 'string' ? params.medicationId : '';
    const scheduledAt = typeof params.scheduledAt === 'string' ? params.scheduledAt : '';
    void (async () => {
      try {
        if (medicationId && scheduledAt) {
          if (action === 'take') await takeDose(medicationId, scheduledAt);
          if (action === 'skip') await skipDose(medicationId, scheduledAt);
        }
      } finally {
        await stopAlarm();
        router.replace('/');
      }
    })();
  }, [ready, params.action, params.medicationId, params.scheduledAt, takeDose, skipDose]);

  // Если принимать уже нечего (например, дозу отметили в другом окне) — тишина.
  useEffect(() => {
    if (!ready) return;
    if (due.length === 0 && !params.action) {
      void stopAlarm();
    }
  }, [ready, due.length, params.action]);

  useEffect(() => {
    if (!ready || due.length > 0) return;
    const timer = setTimeout(() => router.replace('/'), 1200);
    return () => clearTimeout(timer);
  }, [ready, due.length]);

  useEffect(() => {
    const timer = setInterval(() => tick(), 10_000);
    return () => clearInterval(timer);
  }, [tick]);

  const finish = async (action: () => Promise<void>, close = false) => {
    await action();
    await stopAlarm();
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined
    );
    if (close) router.replace('/');
  };

  const takeAll = async () => {
    for (const item of due) {
      await takeDose(item.medicationId, item.scheduledAt.toISOString());
    }
    await stopAlarm();
    router.replace('/');
  };

  return (
    <Screen header={<Header title="Пора принять" subtitle={formatTime(new Date(now))} />}>
      <Card style={styles.banner}>
        <View style={styles.bannerIcon}>
          <Ionicons name="alarm" size={34} color={colors.primary} />
        </View>
        <View style={styles.bannerText}>
          <AppText variant="h2">Будильник приёма</AppText>
          <AppText variant="small" color={colors.textSecondary}>
            {due.length > 0
              ? `Отметьте приём, чтобы выключить сигнал: ${due.length}`
              : 'Сигнал можно выключить.'}
          </AppText>
        </View>
      </Card>

      {!ready ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText variant="small" color={colors.textMuted}>
            Загружаем данные…
          </AppText>
        </View>
      ) : due.length === 0 ? (
        <Card style={styles.empty}>
          <Ionicons name="checkmark-circle" size={30} color={colors.success} />
          <AppText variant="small" color={colors.textSecondary} style={styles.emptyText}>
            Сейчас нет приёмов, которые нужно отметить.
          </AppText>
        </Card>
      ) : (
        <>
          {due.map((item) => (
            <DoseCard
              key={item.key}
              item={item}
              now={now}
              snoozeMinutes={settings.snoozeMinutes}
              onTake={() =>
                void finish(() => takeDose(item.medicationId, item.scheduledAt.toISOString()))
              }
              onSkip={() =>
                void finish(() => skipDose(item.medicationId, item.scheduledAt.toISOString()))
              }
              onSnooze={() =>
                void finish(
                  () => snoozeDose(item.medicationId, item.scheduledAt.toISOString()),
                  true
                )
              }
            />
          ))}
          {due.length > 1 && (
            <BigButton
              title="Принял всё"
              icon="checkmark-done"
              variant="success"
              onPress={() => void takeAll()}
            />
          )}
        </>
      )}

      <BigButton
        title="Выключить сигнал"
        icon="volume-mute"
        variant="secondary"
        onPress={() => void stopAlarm()}
        style={styles.silence}
      />
      <LinkButton
        title="Вернуться в приложение"
        icon="arrow-back"
        onPress={() => {
          void stopAlarm();
          router.replace('/');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  bannerIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerText: { flex: 1, gap: 2 },
  loading: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
  },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyText: { flex: 1 },
  silence: { marginTop: spacing.lg },
});
