import { describe, expect, it } from 'vitest';
import {
  otherSide,
  PrivateSaleCreateSchema,
  PrivateSaleInviteTokenSchema,
  privateSaleDeleteAt,
  privateSaleInviteUrl,
} from './schemas/private-sale';
import {
  EMPTY_BUYER_PART,
  EMPTY_SELLER_PART,
  PrivateSaleBuyerPartSchema,
  privateSaleContract,
  privateSalePartErrors,
  PrivateSaleSellerPartSchema,
  restoreBuyerPart,
  restoreSellerPart,
} from './schemas/private-sale-contract';
import { EMPTY_SALE_CONTRACT } from './sale-contract';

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
    // Only the car: no link, address or number the other side would read on KaufCheck's page.
    for (const label of [
      'Golf, zahlen über https://example.com',
      'Golf www.example.com',
      'Golf sicher-kaufen.de',
      'Golf, Mail an a@example.com',
      'Golf, Tel. 0151 23456789',
      'Golf +49 151 2345678',
      'Golf 030/1234567',
      'Golf, Tel. 0151 234 5678',
      'Golf, zahlen über kauf-sicher.xyz',
    ])
      expect(PrivateSaleCreateSchema.safeParse({ side: 'buyer', label }).success, label).toBe(
        false,
      );
    for (const label of [
      'VW Golf 1.4 TSI, 06/2014, 142.000 km',
      'Fiat 500 C',
      'Peugeot 2008 PureTech 130',
      'Mercedes-Benz E 220 d T-Modell',
      'Golf + 18 Zoll Felgen',
      'Ford Ka+ 70 PS, 2018',
      'Mercedes EQA 250+ 2022',
      'Audi A3 2.0 TDI, 2015, 105 000 km',
    ])
      expect(PrivateSaleCreateSchema.safeParse({ side: 'buyer', label }).success, label).toBe(true);
    expect(otherSide('buyer')).toBe('seller');
    expect(otherSide('seller')).toBe('buyer');
  });
});

describe('the contract of a shared sale', () => {
  it('puts both parts together; ID numbers and birth dates only come from the PDF form', () => {
    const seller = {
      ...EMPTY_SELLER_PART,
      party: { ...EMPTY_SELLER_PART.party, name: 'Erika Musterfrau' },
      price: '8500',
    };
    const buyer = { party: { ...EMPTY_BUYER_PART.party, name: 'Max Mustermann' } };
    const values = privateSaleContract(seller, buyer, {
      seller: { idNumber: 'L01X00T47', birthDate: '1980-05-01' },
      buyer: { idNumber: '', birthDate: '' },
    });
    expect(values).toEqual({
      ...EMPTY_SALE_CONTRACT,
      seller: {
        ...EMPTY_SALE_CONTRACT.seller,
        name: 'Erika Musterfrau',
        idNumber: 'L01X00T47',
        birthDate: '1980-05-01',
      },
      buyer: { ...EMPTY_SALE_CONTRACT.buyer, name: 'Max Mustermann' },
      price: '8500',
    });
    // What nobody filled in stays empty: a line to fill in by hand.
    expect(privateSaleContract(null, null)).toEqual(EMPTY_SALE_CONTRACT);
  });

  it('checks a part as the contract does, by the part’s own fields', () => {
    const seller = {
      ...EMPTY_SELLER_PART,
      party: { ...EMPTY_SELLER_PART.party, email: 'x'.repeat(101) },
      price: '0',
      vin: 'WVWZZZ1KZOW000001',
    };
    expect(Object.keys(privateSalePartErrors('seller', seller)).sort()).toEqual([
      'party.email',
      'price',
      'vin',
    ]);
    const buyer = { party: { ...EMPTY_BUYER_PART.party, name: 'x'.repeat(101) } };
    expect(privateSalePartErrors('buyer', buyer)).toEqual({
      'party.name': 'Bitte höchstens 100 Zeichen.',
    });
    expect(privateSalePartErrors('buyer', EMPTY_BUYER_PART)).toEqual({});
  });

  it('keeps no ID number or birth date and lists each document once', () => {
    const parsed = PrivateSaleSellerPartSchema.parse({
      ...EMPTY_SELLER_PART,
      party: { ...EMPTY_SELLER_PART.party, idNumber: 'L01X00T47', birthDate: '1980-05-01' },
      documents: ['manual', 'registrationPart1', 'manual'],
    });
    expect(parsed.party).not.toHaveProperty('idNumber');
    expect(parsed.party).not.toHaveProperty('birthDate');
    expect(parsed.documents).toEqual(['registrationPart1', 'manual']);
    expect(PrivateSaleBuyerPartSchema.safeParse({}).success).toBe(false);
  });

  it('drops what only makes sense on screen, and characters the database refuses', () => {
    const parsed = PrivateSaleBuyerPartSchema.parse({
      party: {
        ...EMPTY_BUYER_PART.party,
        name: 'Max\u0000 \u202EMustermann\uD800',
        street: 'Hauptstr. 1\n',
      },
    });
    expect(parsed.party.name).toBe('Max Mustermann');
    // Spaces and line breaks stay as typed.
    expect(parsed.party.street).toBe('Hauptstr. 1\n');
  });

  it('reads a part saved before the contract changed, field by field', () => {
    const { keys: _keys, ...withoutKeys } = EMPTY_SELLER_PART;
    const stored = {
      ...withoutKeys,
      party: { name: 'Erika Musterfrau' },
      fuel: 'steam',
      price: '8500',
      answers: { damageOwn: 'no', somethingOld: 'yes' },
      documents: ['manual', 'oldPaper', 42],
    };
    expect(restoreSellerPart(stored)).toEqual({
      ...EMPTY_SELLER_PART,
      party: { ...EMPTY_SELLER_PART.party, name: 'Erika Musterfrau' },
      price: '8500',
      answers: { ...EMPTY_SELLER_PART.answers, damageOwn: 'no' },
      documents: ['manual'],
    });
    expect(restoreSellerPart(null)).toBeNull();
    expect(restoreBuyerPart('x')).toBeNull();
    expect(restoreBuyerPart({})).toEqual(EMPTY_BUYER_PART);
  });
});
