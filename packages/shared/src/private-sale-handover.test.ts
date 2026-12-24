import { describe, expect, it } from 'vitest';
import {
  BuyerHandoverSchema,
  restoreBuyerHandover,
  restoreSellerHandover,
  SellerHandoverSchema,
} from './schemas/private-sale-handover';

const entries = {
  date: '2026-12-24',
  time: '14:30',
  odometerKm: '84.500',
  keys: '2',
  documents: ['registrationPart1'],
  remarks: '',
  paid: true,
};

const fieldsOf = (value: unknown) => {
  const parsed = SellerHandoverSchema.safeParse(value);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.path.join('.'));
};

describe('the handover of a shared sale', () => {
  it('takes the seller’s entries only once the price is paid in full', () => {
    expect(fieldsOf(entries)).toEqual([]);
    expect(fieldsOf({ ...entries, paid: false })).toEqual(['paid']);
    expect(fieldsOf({ ...entries, paid: 'true' })).toEqual(['paid']);
    const { paid: _, ...unpaid } = entries;
    expect(fieldsOf(unpaid)).toEqual(['paid']);
  });

  it('checks the date, the time, the mileage and the keys', () => {
    for (const [change, field] of [
      [{ date: '2026-02-29' }, 'date'],
      [{ date: '24.12.2026' }, 'date'],
      [{ time: '24:00' }, 'time'],
      [{ time: '9:30' }, 'time'],
      [{ odometerKm: '' }, 'odometerKm'],
      [{ odometerKm: '-5' }, 'odometerKm'],
      [{ odometerKm: '2.000.001' }, 'odometerKm'],
      [{ keys: '0' }, 'keys'],
      [{ keys: '21' }, 'keys'],
      [{ keys: 'zwei' }, 'keys'],
    ] as const) {
      expect(fieldsOf({ ...entries, ...change }), JSON.stringify(change)).toEqual([field]);
    }
    expect(fieldsOf({ ...entries, date: '2028-02-29', odometerKm: '0', keys: '20' })).toEqual([]);
  });

  it('stores the entries as they read', () => {
    const parsed = SellerHandoverSchema.parse({
      ...entries,
      odometerKm: ' 120 000 ',
      documents: ['coc', 'registrationPart2', 'coc', 'idCard', 7],
      remarks: '  Kratzer\u200b hinten\n\n\n\nSonst nichts  ',
    });
    expect(parsed.odometerKm).toBe('120 000');
    expect(parsed.documents).toEqual(['registrationPart2', 'coc']);
    expect(parsed.remarks).toBe('Kratzer hinten\n\nSonst nichts');
    expect(fieldsOf({ ...entries, remarks: 'x'.repeat(501) })).toEqual(['remarks']);
    expect(fieldsOf({ ...entries, remarks: Array(9).fill('x').join('\n') })).toEqual(['remarks']);
  });

  it('takes the buyer’s confirmation only with the box ticked', () => {
    expect(
      BuyerHandoverSchema.safeParse({ version: 'v', note: ' Alles da ', received: true }).data,
    ).toEqual({ version: 'v', note: 'Alles da', received: true });
    expect(BuyerHandoverSchema.safeParse({ version: 'v', note: '', received: false }).success).toBe(
      false,
    );
  });

  it('reads stored entries, and nothing from what no longer reads', () => {
    expect(restoreSellerHandover(entries)).toEqual(entries);
    expect(restoreSellerHandover({ ...entries, paid: false })).toBeNull();
    expect(restoreSellerHandover(null)).toBeNull();
    expect(restoreBuyerHandover({ note: 'Alles da' })).toEqual({ note: 'Alles da' });
    expect(restoreBuyerHandover({})).toEqual({ note: '' });
    expect(restoreBuyerHandover(null)).toBeNull();
  });
});
