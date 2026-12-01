import test from 'node:test';
import assert from 'node:assert/strict';
import type { Medication } from '../src/types';
import { DEFAULT_SETTINGS } from '../src/constants/schedule';
import {
  ALARM_DURATION_SECONDS,
  alarmIdFor,
  buildDoseAlarm,
} from '../src/alarm/plan';

function makeMed(overrides: Partial<Medication> = {}): Medication {
  const createdAt = new Date('2026-01-01T00:00:00').getTime();
  return {
    id: 'med-1',
    profileId: 'default',
    name: 'Тестовое лекарство',
    dosage: '100 мг',
    form: 'tablet',
    unit: 'таб.',
    dose: 2,
    notes: '',
    color: '#2358D8',
    stock: 10,
    lowStockDays: 3,
    stockNotifiedDate: null,
    createdAt,
    updatedAt: createdAt,
    archived: false,
    schedule: {
      type: 'daily_times',
      times: ['08:00'],
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      intervalHours: 8,
      startDate: '',
      endDate: null,
    },
    ...overrides,
  };
}

const settings = {
  ...DEFAULT_SETTINGS,
  snoozeMinutes: 20,
  soundEnabled: false,
  vibrationEnabled: false,
};

test('alarmIdFor стабилен и различает дозы', () => {
  const iso = '2026-01-05T08:00:00.000Z';
  assert.equal(alarmIdFor('med-1', iso), `med-1|${iso}`);
  assert.equal(alarmIdFor('med-1', new Date(iso)), `med-1|${iso}`);
  assert.notEqual(alarmIdFor('med-1', iso), alarmIdFor('med-2', iso));
  assert.equal(alarmIdFor('med-1', iso, 'repeat'), `med-1|${iso}|repeat`);
});

test('buildDoseAlarm переносит время, дозу и настройки', () => {
  const med = makeMed();
  const at = new Date('2026-01-05T08:00:00');
  const alarm = buildDoseAlarm(med, { at, scheduledAt: at }, settings);

  assert.equal(alarm.at, at.getTime());
  assert.equal(alarm.scheduledAt, at.toISOString());
  assert.equal(alarm.id, alarmIdFor('med-1', at));
  assert.equal(alarm.medicationId, 'med-1');
  assert.equal(alarm.durationSeconds, ALARM_DURATION_SECONDS);
  assert.equal(alarm.sound, false);
  assert.equal(alarm.vibrate, false);
  assert.equal(alarm.snoozeMinutes, 20);
  assert.match(alarm.title, /Пора принять/);
  assert.match(alarm.body, /2 таб\./);
  assert.match(alarm.body, /08:00/);
});

test('повтор и отложенный сигнал сохраняют исходное время приёма', () => {
  const med = makeMed();
  const dose = new Date('2026-01-05T08:00:00');
  const repeatAt = new Date('2026-01-05T08:15:00');

  const repeat = buildDoseAlarm(med, { at: repeatAt, scheduledAt: dose, repeat: true }, settings);
  assert.equal(repeat.at, repeatAt.getTime());
  assert.equal(repeat.scheduledAt, dose.toISOString());
  assert.match(repeat.id, /\|repeat$/);
  assert.match(repeat.title, /Напоминание/);

  const snoozeAt = new Date('2026-01-05T09:00:00');
  const snooze = buildDoseAlarm(med, { at: snoozeAt, scheduledAt: dose, snooze: true }, settings);
  assert.equal(snooze.at, snoozeAt.getTime());
  assert.equal(snooze.scheduledAt, dose.toISOString());
  assert.notEqual(snooze.id, alarmIdFor('med-1', dose));
});
