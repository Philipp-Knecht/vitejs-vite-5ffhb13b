import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  BATTERY_MODELS,
  BatteryModelSchema,
  batteryModel,
  batterySellerQuestions,
  parseYearMonth,
  sohVerdict,
  warrantiesNewestFirst,
  warrantyState,
  type BatteryWarranty,
} from './battery';
import { makeById } from './makes';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const engineIndex = JSON.parse(readFileSync(path.join(DATA, 'engine-index.json'), 'utf8')) as {
  makes: Record<string, { id: string; name: string }[]>;
};

const warranty = (terms: Partial<BatteryWarranty> = {}): BatteryWarranty => ({
  asOf: '2021-05',
  variant: null,
  years: 8,
  km: 160_000,
  minCapacity: 70,
  source: { label: 'Quelle', url: 'https://example.org/' },
  ...terms,
});

describe('battery models', () => {
  it('are valid, unique and name a model with electric cars registered in Germany', () => {
    const ids = new Set<string>();
    for (const model of BATTERY_MODELS) {
      expect(() => BatteryModelSchema.parse(model), model.id).not.toThrow();
      expect(ids.has(model.id), model.id).toBe(false);
      ids.add(model.id);
      expect(makeById(model.makeId), model.id).not.toBeNull();
      expect(
        engineIndex.makes[model.makeId]?.some((entry) => entry.id === model.id),
        model.id,
      ).toBe(true);
      const engines = JSON.parse(
        readFileSync(path.join(DATA, 'engines', `${model.id}.json`), 'utf8'),
      ) as { engines: { fuel: string; registrations: number }[] };
      const electric = engines.engines
        .filter((engine) => engine.fuel === 'electric')
        .reduce((sum, engine) => sum + engine.registrations, 0);
      expect(electric, model.id).toBeGreaterThanOrEqual(300);
    }
  });

  it('cite every warranty statement and name a minimum either way, not both', () => {
    for (const model of BATTERY_MODELS) {
      for (const statement of model.warranties) {
        expect(statement.source.url.startsWith('https://'), model.id).toBe(true);
        if (statement.minCapacityNote) expect(statement.minCapacity, model.id).toBeNull();
      }
      const dates = warrantiesNewestFirst(model).map((statement) => statement.asOf);
      expect(dates).toEqual([...dates].sort().reverse());
    }
    expect(batteryModel('vw-id-3')?.warranties.length).toBeGreaterThan(0);
    expect(batteryModel('nope')).toBeNull();
  });
});

describe('parseYearMonth', () => {
  it('reads the usual ways to write a first registration', () => {
    expect(parseYearMonth('05/2021')).toEqual({ year: 2021, month: 5 });
    expect(parseYearMonth('5.2021')).toEqual({ year: 2021, month: 5 });
    expect(parseYearMonth(' 2021-05 ')).toEqual({ year: 2021, month: 5 });
    expect(parseYearMonth('12 2019')).toEqual({ year: 2019, month: 12 });
    // Number keypads on phones have no slash.
    expect(parseYearMonth('052021')).toEqual({ year: 2021, month: 5 });
    expect(parseYearMonth('5,2021')).toEqual({ year: 2021, month: 5 });
    // As in field B of the registration certificate.
    expect(parseYearMonth('15.05.2021')).toEqual({ year: 2021, month: 5 });
  });

  it('rejects anything else', () => {
    for (const text of [
      '',
      '2021',
      '13/2021',
      '00/2021',
      '05/21',
      'Mai 2021',
      '05/1989',
      '52021',
      '132021',
      '15.13.2021',
    ]) {
      expect(parseYearMonth(text), text).toBeNull();
    }
  });
});

describe('warrantyState', () => {
  const today = { year: 2026, month: 12 };

  it('counts years and kilometres from the first registration', () => {
    expect(warrantyState(warranty(), { year: 2021, month: 5 }, 45_000, today)).toEqual({
      kind: 'running',
      until: { year: 2029, month: 5 },
      kmLeft: 115_000,
    });
    expect(warrantyState(warranty(), { year: 2021, month: 5 }, null, today)).toEqual({
      kind: 'running',
      until: { year: 2029, month: 5 },
      kmLeft: null,
    });
  });

  it('ends with the month the years are over, or at the kilometre limit', () => {
    expect(warrantyState(warranty(), { year: 2018, month: 12 }, 10_000, today)).toEqual({
      kind: 'expired',
      reason: 'time',
      until: { year: 2026, month: 12 },
    });
    expect(warrantyState(warranty(), { year: 2019, month: 1 }, 10_000, today).kind).toBe('running');
    expect(warrantyState(warranty(), { year: 2022, month: 3 }, 160_000, today)).toEqual({
      kind: 'expired',
      reason: 'km',
      until: { year: 2030, month: 3 },
    });
  });

  it('skips a statement for cars registered later', () => {
    const later = warranty({ fromRegistration: '2021-01' });
    expect(warrantyState(later, { year: 2020, month: 12 }, null, today)).toEqual({
      kind: 'not-applicable',
      from: { year: 2021, month: 1 },
    });
    expect(warrantyState(later, { year: 2021, month: 1 }, null, today).kind).toBe('running');
  });
});

describe('sohVerdict', () => {
  it('uses the value for 50.000 km below it and the one for 200.000 km beyond it', () => {
    expect(sohVerdict(20_000, 92)).toEqual({ kind: 'above', point: { km: 50_000, soh: 92 } });
    expect(sohVerdict(20_000, 91)).toEqual({ kind: 'below', point: { km: 50_000, soh: 92 } });
    expect(sohVerdict(250_000, 80)).toEqual({ kind: 'above', point: { km: 200_000, soh: 80 } });
    expect(sohVerdict(250_000, 79)).toEqual({ kind: 'below', point: { km: 200_000, soh: 80 } });
  });

  it('frames a mileage in between with the values around it', () => {
    expect(sohVerdict(70_000, 93)).toEqual({ kind: 'above', point: { km: 50_000, soh: 92 } });
    expect(sohVerdict(70_000, 90)).toEqual({
      kind: 'between',
      lower: { km: 50_000, soh: 92 },
      upper: { km: 100_000, soh: 88 },
    });
    expect(sohVerdict(70_000, 87)).toEqual({ kind: 'below', point: { km: 100_000, soh: 88 } });
    expect(sohVerdict(100_000, 88)).toEqual({ kind: 'above', point: { km: 100_000, soh: 88 } });
    expect(sohVerdict(100_000, 87)).toEqual({ kind: 'below', point: { km: 100_000, soh: 88 } });
  });
});

describe('batterySellerQuestions', () => {
  const rented = 'Gehört der Akku zum Auto, oder ist er gemietet?';

  it('asks about a rented battery for cars up to 2021 or of unknown age', () => {
    expect(batterySellerQuestions({ year: 2020, month: 11 })).toContain(rented);
    // Ordered before Renault stopped renting in November 2020, registered later.
    expect(batterySellerQuestions({ year: 2021, month: 3 })).toContain(rented);
    expect(batterySellerQuestions(null)).toContain(rented);
    expect(batterySellerQuestions({ year: 2022, month: 1 })).not.toContain(rented);
  });
});
