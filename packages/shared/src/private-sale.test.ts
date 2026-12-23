import { describe, expect, it } from 'vitest';
import {
  otherSide,
  PrivateSaleCreateSchema,
  PrivateSaleInviteTokenSchema,
  privateSaleDeleteAt,
  privateSaleInviteUrl,
} from './schemas/private-sale';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('private sale', () => {
  it('deletes 30 days after completion, at the latest 90 days after the last change', () => {
    const last = new Date('2026-12-23T09:00:00Z');
    expect(privateSaleDeleteAt(null, last)).toEqual(new Date(last.getTime() + 90 * DAY_MS));
    const completed = new Date('2026-12-20T09:00:00Z');
    expect(privateSaleDeleteAt(completed, last)).toEqual(
      new Date(completed.getTime() + 30 * DAY_MS),
    );
    // A change long after completion does not move the date past 30 days.
    expect(privateSaleDeleteAt(completed, new Date('2027-01-10T00:00:00Z'))).toEqual(
      new Date(completed.getTime() + 30 * DAY_MS),
    );
  });

  it('puts the invitation token in the fragment of a link to our own site', () => {
    const token = 'a'.repeat(43);
    expect(privateSaleInviteUrl('https://kaufcheck-app.de', token)).toBe(
      `https://kaufcheck-app.de/kauf/einladung#${token}`,
    );
    expect(PrivateSaleInviteTokenSchema.safeParse({ token }).success).toBe(true);
    expect(PrivateSaleInviteTokenSchema.safeParse({ token: `${token}#` }).success).toBe(false);
    expect(PrivateSaleInviteTokenSchema.safeParse({ token: token.slice(1) }).success).toBe(false);
  });

  it('takes a side and a short label', () => {
    expect(PrivateSaleCreateSchema.parse({ side: 'buyer', label: ' Opel Corsa ' })).toEqual({
      side: 'buyer',
      label: 'Opel Corsa',
    });
    expect(PrivateSaleCreateSchema.safeParse({ side: 'buyer', label: 'O' }).success).toBe(false);
    expect(
      PrivateSaleCreateSchema.safeParse({ side: 'buyer', label: 'Škoda Octavia 🚗' }).success,
    ).toBe(true);
    // Hidden characters could make the label read differently for the other side.
    for (const label of ['Opel \u202EasroC', 'Opel\u200BCorsa', 'Opel\u2028Corsa', 'Opel\tCorsa'])
      expect(PrivateSaleCreateSchema.safeParse({ side: 'buyer', label }).success, label).toBe(
        false,
      );
    expect(otherSide('buyer')).toBe('seller');
    expect(otherSide('seller')).toBe('buyer');
  });
});
