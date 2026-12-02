import test from 'node:test';
import assert from 'node:assert/strict';
import type { DoseEvent, Medication, Schedule } from '../src/types';
import { defaultSchedule } from '../src/constants/schedule';
import { buildReportDoses, MAX_REPORT_DOSES } from '../src/watch/report';

const NOW = new Date('2026-03-10T12:00:00').getTime();

function makeMed(id = 'med-1', overrides: Partial<Medication> = {}, schedule: Partial<Schedule> = {}): Medication {
  const createdAt = new Date('2026-01-01T00:00:00').getTime();
  return {
    id,
    profileId: 'default',
    name: `Лекарство ${id}`,
    dosage: '100 мг',
    form: 'tablet',
    unit: 'таб.',
    dose: 1,
    notes: '',
    color: '#2358D8',
    stock: 10,
    lowStockDays: 3,
    stockNotifiedDate: null,
    createdAt,
    updatedAt: createdAt,
    archived: false,
    ...overrides,
    schedule: { ...defaultSchedule(['08:00', '20:00']), ...schedule },
  };
}

function event(medicationId: string, scheduledAt: Date, status: 'taken' | 'skipped'): DoseEvent {
  return {
    id: `event-${scheduledAt.toISOString()}`,
    medicationId,
    profileId: 'default',
    scheduledAt: scheduledAt.toISOString(),
    status,
    takenAt: scheduledAt.getTime(),
    dose: 1,
  };
}

test('на сервер уходят только приёмы за последнюю неделю', () => {
  const med = makeMed();
  const doses = buildReportDoses([med], [], 'Мама', NOW);
  assert.equal(doses.length, 7 * 2);
  const earliest = new Date(doses[0].scheduledAt);
  assert.equal(earliest.getHours(), 8);
  assert.equal(earliest.getDate(), 4);
  assert.equal(earliest.getMonth(), 2);
});

test('статусы и названия передаются как есть', () => {
  const med = makeMed('med-1', { name: 'Аспирин' });
  const todayMorning = new Date('2026-03-10T08:00:00');
  const yesterdayEvening = new Date('2026-03-09T20:00:00');
  const doses = buildReportDoses(
    [med],
    [
      event('med-1', todayMorning, 'taken'),
      event('med-1', yesterdayEvening, 'skipped'),
    ],
    'Мама',
    NOW
  );

  const taken = doses.find(
    (item) => item.scheduledAt === todayMorning.toISOString()
  );
  const skipped = doses.find(
    (item) => item.scheduledAt === yesterdayEvening.toISOString()
  );
  assert.equal(taken?.status, 'taken');
  assert.equal(skipped?.status, 'skipped');
  assert.equal(taken?.medicationName, 'Аспирин');
  assert.equal(taken?.profileName, 'Мама');
});

test('пропущенный приём без отметки помечается как missed', () => {
  const med = makeMed();
  const doses = buildReportDoses([med], [], 'Я', NOW);
  const yesterdayMorning = new Date('2026-03-09T08:00:00').toISOString();
  assert.equal(
    doses.find((item) => item.scheduledAt === yesterdayMorning)?.status,
    'missed'
  );
});

test('будущий приём сегодня остаётся planned', () => {
  const med = makeMed();
  const doses = buildReportDoses([med], [], 'Я', NOW);
  const todayEvening = new Date('2026-03-10T20:00:00').toISOString();
  assert.equal(
    doses.find((item) => item.scheduledAt === todayEvening)?.status,
    'planned'
  );
});

test('пачка не превышает лимит сервера и не теряет свежие приёмы', () => {
  const meds = Array.from({ length: 30 }, (_, index) => makeMed(`med-${index}`));
  const doses = buildReportDoses(meds, [], 'Я', NOW);
  assert.equal(doses.length, MAX_REPORT_DOSES);
  const latest = new Date(doses[doses.length - 1].scheduledAt);
  assert.equal(latest.getDate(), 10);
  assert.equal(latest.getHours(), 20);
});

test('без лекарств отчёт пустой', () => {
  assert.deepEqual(buildReportDoses([], [], 'Я', NOW), []);
});
