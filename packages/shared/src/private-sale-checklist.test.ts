import { describe, expect, it } from 'vitest';
import { restoreChecklist, saleChecklistToggleSchema } from './schemas/private-sale-checklist';

describe('the steps after the handover', () => {
  it('takes only the side’s own steps', () => {
    expect(
      saleChecklistToggleSchema('seller').safeParse({ step: 'notice', done: true }).success,
    ).toBe(true);
    expect(
      saleChecklistToggleSchema('seller').safeParse({ step: 'registration', done: true }).success,
    ).toBe(false);
    expect(
      saleChecklistToggleSchema('buyer').safeParse({ step: 'registration', done: false }).success,
    ).toBe(true);
    expect(saleChecklistToggleSchema('buyer').safeParse({ step: 'myCar' }).success).toBe(false);
  });

  it('restores only the side’s own steps with a valid time', () => {
    const at = '2026-12-24T10:00:00.000Z';
    expect(
      restoreChecklist('seller', { notice: at, registration: at, tax: 'gestern', app: 3 }),
    ).toEqual({ notice: at });
    expect(restoreChecklist('buyer', { registration: at, myCar: at })).toEqual({
      registration: at,
      myCar: at,
    });
    expect(restoreChecklist('buyer', null)).toEqual({});
    expect(restoreChecklist('buyer', [at])).toEqual({});
  });
});
