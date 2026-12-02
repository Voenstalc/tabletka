import { useEffect, useState } from 'react';
import { Alert, AppState, StyleSheet, Switch, View } from 'react-native';
import { startOfDay } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/AppText';
import { Badge, SectionTitle, type Tone } from '@/components/Badge';
import { BigButton, LinkButton } from '@/components/BigButton';
import { Card } from '@/components/Card';
import { Segmented } from '@/components/Chip';
import { Field } from '@/components/Field';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { colors, spacing } from '@/constants/theme';
import { formatShortDate, formatTime } from '@/lib/date';
import { useAppStore } from '@/store/appStore';
import { useWatchStore } from '@/watch/store';
import type { WatchDose, WatchDoseStatus } from '@/watch/types';

const STATUS: Record<WatchDoseStatus, { label: string; tone: Tone }> = {
  taken: { label: 'Принято', tone: 'success' },
  skipped: { label: 'Пропущено', tone: 'warning' },
  missed: { label: 'Не отмечено', tone: 'danger' },
  planned: { label: 'Запланировано', tone: 'muted' },
};

function formatMoment(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = startOfDay(new Date());
  const day = startOfDay(date);
  const diff = Math.round((today.getTime() - day.getTime()) / 86400000);
  const time = formatTime(date);
  if (diff === 0) return `сегодня, ${time}`;
  if (diff === 1) return `вчера, ${time}`;
  return `${formatShortDate(date)}, ${time}`;
}

function showError(text: string): void {
  Alert.alert('Не получилось', text);
}

function DoseRow({ dose }: { dose: WatchDose }) {
  const status = STATUS[dose.status] ?? STATUS.planned;
  return (
    <View style={styles.doseRow}>
      <View style={styles.doseTexts}>
        <AppText variant="small" weight="700">
          {dose.medicationName}
        </AppText>
        <AppText variant="tiny" color={colors.textMuted}>
          {formatMoment(dose.scheduledAt)}
        </AppText>
      </View>
      <Badge label={status.label} tone={status.tone} small />
    </View>
  );
}

export default function WatchScreen() {
  const token = useWatchStore((state) => state.token);
  const email = useWatchStore((state) => state.email);
  const busy = useWatchStore((state) => state.busy);
  const wards = useWatchStore((state) => state.wards);
  const watchers = useWatchStore((state) => state.watchers);
  const invite = useWatchStore((state) => state.invite);
  const doses = useWatchStore((state) => state.doses);
  const loadingDoses = useWatchStore((state) => state.loadingDoses);
  const init = useWatchStore((state) => state.init);
  const refresh = useWatchStore((state) => state.refresh);
  const login = useWatchStore((state) => state.login);
  const register = useWatchStore((state) => state.register);
  const logout = useWatchStore((state) => state.logout);
  const createInvite = useWatchStore((state) => state.createInvite);
  const redeem = useWatchStore((state) => state.redeem);
  const unlink = useWatchStore((state) => state.unlink);
  const loadDoses = useWatchStore((state) => state.loadDoses);

  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    if (token) void refresh();
  }, [token, refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && useWatchStore.getState().token) {
        void useWatchStore.getState().refresh();
      }
    });
    return () => subscription.remove();
  }, []);

  const submit = async () => {
    const loginEmail = emailInput.trim();
    if (!loginEmail || !password) {
      showError('Заполните почту и пароль.');
      return;
    }
    const error =
      mode === 'login'
        ? await login(loginEmail, password)
        : await register(loginEmail, password);
    if (error) {
      showError(error);
      return;
    }
    setPassword('');
  };

  const onRedeem = async () => {
    const value = code.trim();
    if (!value) {
      showError('Введите код, который назвал родственник.');
      return;
    }
    const error = await redeem(value);
    if (error) {
      showError(error);
      return;
    }
    setCode('');
    Alert.alert('Готово', 'Теперь вы видите приёмы родственника.');
  };

  const onRefresh = async () => {
    const error = await refresh();
    if (error) showError(error);
    if (expanded) {
      const dosesError = await loadDoses(expanded);
      if (dosesError) showError(dosesError);
    }
  };

  const onInvite = async () => {
    const error = await createInvite();
    if (error) showError(error);
  };

  const onToggleDoses = async (linkId: number) => {
    if (expanded === linkId) {
      setExpanded(null);
      return;
    }
    setExpanded(linkId);
    if (!doses[linkId]) {
      const error = await loadDoses(linkId);
      if (error) showError(error);
    }
  };

  const confirmUnlink = (linkId: number, who: string) => {
    Alert.alert(
      'Отключить?',
      `${who} больше не будет видеть отметки приёма.`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Отключить',
          style: 'destructive',
          onPress: () => {
            void unlink(linkId).then((error) => {
              if (error) showError(error);
            });
          },
        },
      ]
    );
  };

  if (!token) {
    return (
      <Screen header={<Header title="Наблюдение" back subtitle="Приём лекарств у близких" />}>
        <Card>
          <Segmented
            options={[
              { value: 'login' as const, label: 'Вход' },
              { value: 'register' as const, label: 'Регистрация' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <View style={styles.form}>
            <Field
              label="Почта"
              value={emailInput}
              onChangeText={setEmailInput}
              placeholder="name@example.ru"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Field
              label="Пароль"
              value={password}
              onChangeText={setPassword}
              placeholder="Не короче 8 символов"
              secureTextEntry
              autoCapitalize="none"
              hint={mode === 'register' ? 'Придумайте пароль не короче 8 символов.' : undefined}
            />
            <BigButton
              title={mode === 'login' ? 'Войти' : 'Создать аккаунт'}
              icon="log-in-outline"
              onPress={() => void submit()}
              loading={busy}
            />
          </View>
        </Card>

        <AppText variant="small" color={colors.textSecondary} style={styles.note}>
          Аккаунт нужен, чтобы связать два телефона. Один телефон — у того, кто
          принимает лекарства, второй — у родственника.
        </AppText>
        <AppText variant="tiny" color={colors.textMuted} style={styles.note}>
          На сервер уходят только названия лекарств, время и отметка о приёме.
          Расписание, остатки и заметки остаются на телефоне.
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen header={<Header title="Наблюдение" back subtitle="Приём лекарств у близких" />}>
      <Card style={styles.account}>
        <View style={styles.accountIcon}>
          <Ionicons name="person-circle-outline" size={28} color={colors.primary} />
        </View>
        <View style={styles.flex}>
          <AppText variant="tiny" color={colors.textMuted} weight="700">
            ВЫ ВОШЛИ КАК
          </AppText>
          <AppText variant="small" weight="700" numberOfLines={1}>
            {email}
          </AppText>
        </View>
        <LinkButton title="Выйти" color={colors.danger} onPress={() => void logout()} />
      </Card>

      <SectionTitle
        title="Мои родственники"
        right={
          <LinkButton
            title="Обновить"
            icon="refresh-outline"
            onPress={() => void onRefresh()}
          />
        }
      />
      {wards.length === 0 ? (
        <AppText variant="small" color={colors.textSecondary} style={styles.note}>
          Пока никого нет. Введите код, который родственник создал у себя в
          приложении.
        </AppText>
      ) : (
        wards.map((ward) => (
          <Card key={ward.linkId} style={styles.card}>
            <AppText variant="body" weight="700">
              {ward.profileName || 'Родственник'}
            </AppText>
            <AppText variant="tiny" color={colors.textMuted}>
              {ward.email}
            </AppText>
            <AppText variant="tiny" color={colors.textSecondary}>
              {ward.updatedAt
                ? `Обновлено ${formatMoment(ward.updatedAt)}`
                : 'Пока нет отметок о приёме'}
            </AppText>

            <View style={styles.rowButtons}>
              <BigButton
                title={expanded === ward.linkId ? 'Скрыть приёмы' : 'Показать приёмы'}
                icon={expanded === ward.linkId ? 'chevron-up' : 'eye-outline'}
                variant="secondary"
                size="md"
                loading={loadingDoses === ward.linkId}
                onPress={() => void onToggleDoses(ward.linkId)}
                style={styles.grow}
              />
              <LinkButton
                title="Отключить"
                color={colors.danger}
                onPress={() => confirmUnlink(ward.linkId, 'Этот родственник')}
              />
            </View>

            {expanded === ward.linkId && (
              <View style={styles.doses}>
                {(doses[ward.linkId] ?? []).length === 0 ? (
                  <AppText variant="small" color={colors.textSecondary}>
                    Отметок за последние два дня нет. Родственник ещё не открывал
                    приложение.
                  </AppText>
                ) : (
                  (doses[ward.linkId] ?? []).map((dose) => (
                    <DoseRow
                      key={`${dose.medicationId}-${dose.scheduledAt}`}
                      dose={dose}
                    />
                  ))
                )}
              </View>
            )}
          </Card>
        ))
      )}

      <Card style={styles.card}>
        <Field
          label="Код от родственника"
          value={code}
          onChangeText={setCode}
          placeholder="ABCDE-FGHJK"
          autoCapitalize="characters"
          autoCorrect={false}
          hint="Код действует 30 минут."
        />
        <BigButton
          title="Подключиться"
          icon="link-outline"
          onPress={() => void onRedeem()}
          loading={busy}
        />
      </Card>

      <SectionTitle title="Мои приёмы" />
      <Card style={styles.card}>
        <View style={styles.switchRow}>
          <View style={styles.grow}>
            <AppText variant="small" weight="700">
              Делиться отметками приёма
            </AppText>
            <AppText variant="tiny" color={colors.textMuted} style={styles.switchHint}>
              Родственник увидит названия лекарств и время приёмов за последние
              дни — только смотреть, без изменений.
            </AppText>
          </View>
          <Switch
            value={settings.watchShareEnabled}
            onValueChange={(value) =>
              void updateSettings({ watchShareEnabled: value })
            }
            trackColor={{ false: colors.border, true: colors.primarySoft }}
            thumbColor={settings.watchShareEnabled ? colors.primary : colors.white}
          />
        </View>
      </Card>

      <Card style={styles.card}>
        {settings.watchShareEnabled ? (
          <>
            <BigButton
              title={invite ? 'Создать новый код' : 'Создать код для родственника'}
              icon="key-outline"
              variant={invite ? 'secondary' : 'primary'}
              onPress={() => void onInvite()}
              loading={busy}
            />
            {!!invite && (
              <View style={styles.invite}>
                <AppText variant="tiny" color={colors.textMuted} weight="700">
                  КОД ДЛЯ РОДСТВЕННИКА
                </AppText>
                <AppText variant="display" weight="800" style={styles.inviteCode}>
                  {invite.code}
                </AppText>
                <AppText variant="small" color={colors.textSecondary} align="center">
                  Назовите код по телефону. Действует до {formatTime(new Date(invite.expiresAt))}.
                </AppText>
              </View>
            )}
          </>
        ) : (
          <AppText variant="small" color={colors.textSecondary}>
            Сначала включите «Делиться отметками приёма». Без этого родственник
            не увидит ваши приёмы.
          </AppText>
        )}

        {watchers.length > 0 && (
          <View style={styles.watchers}>
            <AppText variant="tiny" color={colors.textMuted} weight="700">
              СМОТРЯТ ЗА ВАМИ
            </AppText>
            {watchers.map((watcher) => (
              <View key={watcher.linkId} style={styles.watcherRow}>
                <AppText variant="small" style={styles.flex} numberOfLines={1}>
                  {watcher.email}
                </AppText>
                <LinkButton
                  title="Отключить"
                  color={colors.danger}
                  onPress={() => confirmUnlink(watcher.linkId, 'Наблюдатель')}
                />
              </View>
            ))}
          </View>
        )}
      </Card>

      <AppText variant="tiny" color={colors.textMuted} style={styles.note}>
        На сервере хранятся только отметки за последние две недели. Всё старше
        удаляется автоматически.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { marginTop: spacing.lg },
  note: { marginTop: spacing.lg },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  accountIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  card: { gap: spacing.sm, marginBottom: spacing.md },
  rowButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  grow: { flex: 1 },
  doses: {
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  doseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  doseTexts: { flex: 1, gap: 2 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  switchHint: { marginTop: 2 },
  invite: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  inviteCode: { letterSpacing: 2 },
  watchers: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  watcherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
