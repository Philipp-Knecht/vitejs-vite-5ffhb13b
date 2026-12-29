import {
  EMPTY_BUYER_PART,
  EMPTY_SELLER_PART,
  type PrivateSaleCreated,
  type PrivateSaleDetail,
  type PrivateSaleDto,
  type PrivateSaleInvite,
  type PrivateSaleInvitePreview,
  type PrivateSalesResponse,
  type PublicConfig,
} from '@kaufcheck/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { BuiltApp } from '../src/app';
import { runMaintenance } from '../src/application/maintenance';
import { sha256 } from '../src/lib/crypto';
import { createTestApp, errorOf, eventually, PASSWORD, resetDatabase, TestClient } from './helpers';

const DAY_MS = 24 * 60 * 60 * 1000;
const tokenOf = (url: string) => new URL(url).hash.slice(1);
/** The fields a refused request names. */
const fieldsOf = (response: Parameters<typeof errorOf>[0]) =>
  Object.keys(errorOf(response).details?.fieldErrors ?? {});

describe('Privatkauf-Begleiter (shared private sale)', () => {
  let built: BuiltApp;
  const start = new Date('2026-12-23T09:00:00Z');
  let clock = start;

  beforeAll(async () => {
    built = await createTestApp({}, { now: () => clock });
  });
  beforeEach(async () => {
    clock = start;
    await resetDatabase(built.services.db);
  });
  afterAll(() => built.app.close());

  const client = () => new TestClient(built.app, () => clock);

  async function ownerWithSale(side: 'seller' | 'buyer' = 'seller') {
    const owner = client();
    const account = await owner.register();
    const response = await owner.post('/api/sales', { side, label: '  VW Golf 7  ' });
    expect(response.statusCode, response.body).toBe(201);
    const created = response.json<PrivateSaleCreated>();
    return { owner, account, ...created, token: tokenOf(created.invite.url) };
  }

  it('starts a sale with an account and returns the invitation once', async () => {
    const anonymous = client();
    const refused = await anonymous.post('/api/sales', { side: 'seller', label: 'VW Golf 7' });
    expect(refused.statusCode).toBe(401);

    const { owner, sale, invite, token } = await ownerWithSale();
    expect(sale).toMatchObject({
      label: 'VW Golf 7',
      you: 'seller',
      access: 'owner',
      counterpart: 'invited',
      inviteExpiresAt: new Date(start.getTime() + 14 * DAY_MS).toISOString(),
      completedAt: null,
      deleteAt: new Date(start.getTime() + 90 * DAY_MS).toISOString(),
    });
    // The link points to our own site, with the token in the fragment.
    expect(invite.url).toMatch(/^http:\/\/localhost:5173\/kauf\/einladung#[A-Za-z0-9_-]{43}$/);
    expect(invite.expiresAt).toBe(sale.inviteExpiresAt);
    // Only the hash is stored.
    const row = await built.services.db.privateSale.findUniqueOrThrow({ where: { id: sale.id } });
    expect(row.inviteTokenHash).toBe(sha256(token));
    expect(JSON.stringify(row)).not.toContain(token);

    const list = (await owner.get('/api/sales')).json<PrivateSalesResponse>();
    expect(list.items.map((item) => item.id)).toEqual([sale.id]);
    expect(list.limit).toBe(10);
    // The listing never repeats the link.
    expect(JSON.stringify(list)).not.toContain(token);
  });

  it('checks the input', async () => {
    const owner = client();
    await owner.register();
    for (const body of [
      {},
      { side: 'dealer', label: 'VW Golf 7' },
      { side: 'seller', label: ' x ' },
      { side: 'seller', label: 'VW\nGolf' },
      { side: 'seller', label: 'VW \u202EfloG' },
      { side: 'seller', label: 'x'.repeat(61) },
      { side: 'seller', label: 'Golf, Zahlung über sicher-kaufen.de' },
    ]) {
      const response = await owner.post('/api/sales', body);
      expect(response.statusCode, JSON.stringify(body)).toBe(400);
      expect(errorOf(response).code).toBe('VALIDATION_ERROR');
    }
    const label = errorOf(await owner.post('/api/sales', { side: 'buyer', label: '' }));
    expect(label.message).toContain('um welches Auto es geht');
  });

  it('lets the other side join by link, without an account', async () => {
    const { owner, sale, token } = await ownerWithSale('buyer');
    const guest = client();

    const preview = await guest.post('/api/sales/invitations/preview', { token });
    expect(preview.statusCode, preview.body).toBe(200);
    expect(preview.json<PrivateSaleInvitePreview>()).toEqual({
      label: 'VW Golf 7',
      you: 'seller',
      expiresAt: sale.inviteExpiresAt,
      own: false,
    });
    // The owner opening the own link is told so and cannot join.
    const own = (
      await owner.post('/api/sales/invitations/preview', { token })
    ).json<PrivateSaleInvitePreview>();
    expect(own).toMatchObject({ own: true });
    const selfJoin = await owner.post('/api/sales/invitations/accept', { token });
    expect(selfJoin.statusCode).toBe(403);
    expect(errorOf(selfJoin).message).toContain('dein eigener Kauf');

    const accepted = await guest.post('/api/sales/invitations/accept', { token });
    expect(accepted.statusCode, accepted.body).toBe(200);
    expect(accepted.json()).toEqual({ id: sale.id });
    const cookie = accepted.cookies.find((item) => item.name === 'kc_sale');
    expect(cookie).toMatchObject({
      path: `/api/sales/${sale.id}`,
      httpOnly: true,
      sameSite: 'Lax',
    });
    // The cookie ends a day after the sale would be deleted, never later.
    expect((cookie as { expires?: Date }).expires?.toISOString()).toBe(
      new Date(start.getTime() + 91 * DAY_MS).toISOString(),
    );
    const row = await built.services.db.privateSale.findUniqueOrThrow({ where: { id: sale.id } });
    expect(row.guestTokenHash).toBe(sha256(cookie!.value));
    expect(row.inviteTokenHash).toBeNull();

    const forGuest = (await guest.get(`/api/sales/${sale.id}`)).json<PrivateSaleDto>();
    expect(forGuest).toMatchObject({
      access: 'guest',
      you: 'seller',
      counterpart: 'joined',
      inviteExpiresAt: null,
    });
    const forOwner = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDto>();
    expect(forOwner).toMatchObject({ access: 'owner', you: 'buyer', counterpart: 'joined' });

    // The link is used up.
    const again = await client().post('/api/sales/invitations/accept', { token });
    expect(again.statusCode).toBe(404);
    expect(errorOf(again).message).toContain('gilt nicht (mehr)');
    expect((await client().post('/api/sales/invitations/preview', { token })).statusCode).toBe(404);
    // A new link only once the guest is gone.
    expect((await owner.post(`/api/sales/${sale.id}/invite`)).statusCode).toBe(403);
  });

  it('lets each side fill in its own part of the contract, without ID numbers or birth dates', async () => {
    const { owner, sale, token } = await ownerWithSale('seller');
    const guest = client();
    expect((await guest.post('/api/sales/invitations/accept', { token })).statusCode).toBe(200);
    expect(sale.parts).toEqual({ seller: null, buyer: null });

    const sellerPart = {
      ...EMPTY_SELLER_PART,
      party: {
        ...EMPTY_SELLER_PART.party,
        name: 'Erika Musterfrau',
        idNumber: 'L01X00T47',
        birthDate: '1980-05-01',
      },
      make: 'Volkswagen',
      model: 'Golf',
      vin: 'WVWZZZ1KZAW000001',
      price: '8500',
      documents: ['registrationPart2', 'registrationPart1', 'registrationPart1'],
    };
    clock = new Date(start.getTime() + 2 * DAY_MS);
    const saved = await owner.put(`/api/sales/${sale.id}/part`, sellerPart);
    expect(saved.statusCode, saved.body).toBe(200);
    const detail = saved.json<PrivateSaleDetail>();
    expect(detail.parts.buyer).toBeNull();
    expect(detail.parts.seller).toEqual({
      values: {
        ...EMPTY_SELLER_PART,
        party: { ...EMPTY_SELLER_PART.party, name: 'Erika Musterfrau' },
        make: 'Volkswagen',
        model: 'Golf',
        vin: 'WVWZZZ1KZAW000001',
        price: '8500',
        documents: ['registrationPart1', 'registrationPart2'],
      },
      updatedAt: clock.toISOString(),
    });
    expect(detail.lastActivityAt).toBe(clock.toISOString());
    // The ID number and the birth date are never stored.
    const row = await built.services.db.privateSale.findUniqueOrThrow({ where: { id: sale.id } });
    expect(JSON.stringify(row.sellerPart)).not.toContain('L01X00T47');
    expect(JSON.stringify(row.sellerPart)).not.toContain('1980');
    // Personal data stays out of every cache, however the address is written.
    expect(saved.headers['cache-control']).toBe('private, no-store');
    for (const url of [`/api/%73ales/${sale.id}`, '/api/sales?x=1'])
      expect((await owner.get(url)).headers['cache-control'], url).toBe('private, no-store');

    // Only the own side's part, checked as for the contract.
    expect((await owner.put(`/api/sales/${sale.id}/part`, EMPTY_BUYER_PART)).statusCode).toBe(400);
    const wrong = await owner.put(`/api/sales/${sale.id}/part`, {
      ...EMPTY_SELLER_PART,
      price: 'zwölf',
      party: { ...EMPTY_SELLER_PART.party, name: 'x'.repeat(101) },
    });
    expect(wrong.statusCode).toBe(400);
    expect(errorOf(wrong).details?.fieldErrors).toMatchObject({
      price: [expect.stringContaining('ganzen Euro')],
      'party.name': [expect.stringContaining('höchstens 100 Zeichen')],
    });

    // The guest fills in the buyer's part; the cookie follows the new deletion date.
    clock = new Date(start.getTime() + 10 * DAY_MS);
    // A character the database would refuse is dropped, as in the PDF.
    const buyerPart = { party: { ...EMPTY_BUYER_PART.party, name: 'Max Mustermann\u0000' } };
    const fromGuest = await guest.put(`/api/sales/${sale.id}/part`, buyerPart);
    expect(fromGuest.statusCode, fromGuest.body).toBe(200);
    expect(fromGuest.json<PrivateSaleDetail>().parts.buyer?.values.party.name).toBe(
      'Max Mustermann',
    );
    const cookie = fromGuest.cookies.find((item) => item.name === 'kc_sale');
    expect((cookie as { expires?: Date }).expires?.toISOString()).toBe(
      new Date(clock.getTime() + 91 * DAY_MS).toISOString(),
    );
    // Both sides see both parts.
    for (const side of [owner, guest]) {
      const seen = (await side.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
      expect(seen.parts.seller?.values.party.name).toBe('Erika Musterfrau');
      expect(seen.parts.buyer?.values.party.name).toBe('Max Mustermann');
    }
    // Nobody else.
    expect((await client().put(`/api/sales/${sale.id}/part`, buyerPart)).statusCode).toBe(404);

    // A part saved before the contract changed is still read, field by field.
    const { keys: _keys, ...older } = EMPTY_SELLER_PART;
    await built.services.db.privateSale.update({
      where: { id: sale.id },
      data: { sellerPart: { ...older, party: { name: 'Erika Musterfrau' }, fuel: 'steam' } },
    });
    const restored = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(restored.parts.seller?.values).toEqual({
      ...EMPTY_SELLER_PART,
      party: { ...EMPTY_SELLER_PART.party, name: 'Erika Musterfrau' },
    });

    // A removed guest's part goes with them.
    expect((await owner.delete(`/api/sales/${sale.id}/guest`)).statusCode).toBe(204);
    const after = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(after.parts.buyer).toBeNull();
    expect(after.parts.seller).not.toBeNull();

    // A completed sale stays as it is.
    await built.services.db.privateSale.update({
      where: { id: sale.id },
      data: { completedAt: clock },
    });
    const late = await owner.put(`/api/sales/${sale.id}/part`, EMPTY_SELLER_PART);
    expect(late.statusCode).toBe(403);
    expect(errorOf(late).message).toContain('abgeschlossen');
  });

  it('lets the buyer ask questions from the list and the seller answer them', async () => {
    const { owner, sale, token } = await ownerWithSale('seller');
    const guest = client();
    expect((await guest.post('/api/sales/invitations/accept', { token })).statusCode).toBe(200);
    expect(sale.questions).toEqual({ asked: null, replies: null });

    // The buyer picks questions: each known one once, in the order of the list.
    clock = new Date(start.getTime() + DAY_MS);
    const asked = await guest.put(`/api/sales/${sale.id}/questions`, {
      asked: ['smoking', 'service', 'smoking', 'askAnything'],
    });
    expect(asked.statusCode, asked.body).toBe(200);
    expect(asked.json<PrivateSaleDetail>().questions).toEqual({
      asked: { values: ['service', 'smoking'], updatedAt: clock.toISOString() },
      replies: null,
    });
    expect(asked.json<PrivateSaleDetail>().lastActivityAt).toBe(clock.toISOString());

    // The seller answers; what is not sent stays unanswered, the note is stored as it reads.
    clock = new Date(start.getTime() + 2 * DAY_MS);
    const answered = await owner.put(`/api/sales/${sale.id}/questions`, {
      replies: {
        service: {
          answer: 'yes',
          note: '  Zuletzt im März\u202e, Werkstatt in Köln  ',
          inContract: true,
        },
        smoking: { answer: 'no', note: '' },
        // Into the contract only with an answer, and not for the way to the sale.
        rust: { answer: '', note: '', inContract: true },
        testDrive: { answer: 'yes', note: '', inContract: true },
      },
    });
    expect(answered.statusCode, answered.body).toBe(200);
    const replies = answered.json<PrivateSaleDetail>().questions.replies;
    expect(replies?.updatedAt).toBe(clock.toISOString());
    expect(replies?.values.service).toEqual({
      answer: 'yes',
      note: 'Zuletzt im März, Werkstatt in Köln',
      inContract: true,
    });
    expect(replies?.values.smoking).toEqual({ answer: 'no', note: '', inContract: false });
    expect(replies?.values.rust).toEqual({ answer: '', note: '', inContract: false });
    expect(replies?.values.testDrive.inContract).toBe(false);
    expect(replies?.values.pets).toEqual({ answer: '', note: '', inContract: false });
    // Both sides see both.
    for (const side of [owner, guest]) {
      const seen = (await side.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
      expect(seen.questions.asked?.values).toEqual(['service', 'smoking']);
      expect(seen.questions.replies?.values.service.answer).toBe('yes');
    }

    // Each side only its own: the seller asks nothing, the buyer answers nothing.
    expect(
      (await owner.put(`/api/sales/${sale.id}/questions`, { asked: ['rust'] })).statusCode,
    ).toBe(400);
    expect((await guest.put(`/api/sales/${sale.id}/questions`, { replies: {} })).statusCode).toBe(
      400,
    );
    const long = await owner.put(`/api/sales/${sale.id}/questions`, {
      replies: { rust: { answer: 'yes', note: 'x'.repeat(301) } },
    });
    expect(long.statusCode).toBe(400);
    expect(errorOf(long).details?.fieldErrors).toMatchObject({
      'replies.rust.note': [expect.stringContaining('höchstens 300 Zeichen')],
    });
    const lines = await owner.put(`/api/sales/${sale.id}/questions`, {
      replies: { rust: { answer: 'yes', note: 'a\nb\nc\nd\ne\nf' } },
    });
    expect(errorOf(lines).details?.fieldErrors).toMatchObject({
      'replies.rust.note': [expect.stringContaining('höchstens 5 Zeilen')],
    });
    expect(
      (await client().put(`/api/sales/${sale.id}/questions`, { asked: ['rust'] })).statusCode,
    ).toBe(404);

    // Answers to a question since dropped from the list are left out when read.
    await built.services.db.privateSale.update({
      where: { id: sale.id },
      data: {
        buyerQuestions: ['service', 'askAnything'],
        sellerReplies: { service: { answer: 'maybe', note: 'x' }, askAnything: { answer: 'yes' } },
      },
    });
    const restored = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(restored.questions.asked?.values).toEqual(['service']);
    expect(restored.questions.replies?.values.service).toEqual({
      answer: '',
      note: '',
      inContract: false,
    });
    expect(Object.keys(restored.questions.replies?.values ?? {})).not.toContain('askAnything');

    // A removed buyer's questions go with them, and so do the answers written for them.
    expect((await owner.delete(`/api/sales/${sale.id}/guest`)).statusCode).toBe(204);
    const after = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(after.questions).toEqual({ asked: null, replies: null });
    // Without a buyer there is nobody to answer: nothing is saved for the next one.
    const nobody = await owner.put(`/api/sales/${sale.id}/questions`, {
      replies: { service: { answer: 'yes', note: 'Für den vorigen Käufer' } },
    });
    expect(nobody.statusCode).toBe(403);
    expect(errorOf(nobody).message).toContain('nicht mehr dabei');

    // A completed sale stays as it is.
    await built.services.db.privateSale.update({
      where: { id: sale.id },
      data: { completedAt: clock },
    });
    const late = await owner.put(`/api/sales/${sale.id}/questions`, { replies: {} });
    expect(late.statusCode).toBe(403);
  });

  it('lets a buyer who started the sale ask, and a seller who leaves take the answers along', async () => {
    const { owner, sale, token } = await ownerWithSale('buyer');
    const guest = client();
    await guest.post('/api/sales/invitations/accept', { token });
    expect(
      (await owner.put(`/api/sales/${sale.id}/questions`, { asked: ['testDrive'] })).statusCode,
    ).toBe(200);
    const answered = await guest.put(`/api/sales/${sale.id}/questions`, {
      replies: { testDrive: { answer: 'yes', note: 'Mit Führerschein' } },
    });
    expect(answered.statusCode, answered.body).toBe(200);
    expect((await guest.delete(`/api/sales/${sale.id}/guest`)).statusCode).toBe(204);
    const after = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(after.questions.asked?.values).toEqual(['testDrive']);
    expect(after.questions.replies).toBeNull();
  });

  it('lets the seller enter the handover and the buyer confirm it, which completes the sale', async () => {
    const { owner, sale, token } = await ownerWithSale('seller');
    expect(sale.handover).toEqual({ seller: null, buyer: null });
    const entries = {
      date: '2026-12-24',
      time: '14:30',
      odometerKm: ' 84.500 ',
      keys: '2',
      documents: ['registrationPart2', 'registrationPart1', 'registrationPart2', 'unknown'],
      remarks: '  Kratzer\u202e an der Stoßstange hinten  ',
      paid: true,
    };
    clock = new Date('2026-12-24T15:00:00Z');

    // Not on their own: the buyer takes part.
    const alone = await owner.put(`/api/sales/${sale.id}/handover`, entries);
    expect(alone.statusCode).toBe(403);
    expect(errorOf(alone).message).toContain('Käufer ist nicht dabei');
    const guest = client();
    expect((await guest.post('/api/sales/invitations/accept', { token })).statusCode).toBe(200);
    expect(
      (await guest.put(`/api/sales/${sale.id}/questions`, { asked: ['rust'] })).statusCode,
    ).toBe(200);
    const answered = await owner.put(`/api/sales/${sale.id}/questions`, {
      replies: { rust: { answer: 'no', note: '', inContract: true } },
    });
    expect(answered.statusCode, answered.body).toBe(200);

    // Nothing to confirm yet.
    const early = await guest.put(`/api/sales/${sale.id}/handover`, {
      version: '',
      note: '',
      received: true,
    });
    expect(early.statusCode).toBe(403);
    expect(errorOf(early).message).toContain('noch nicht eingetragen');

    // The seller's checks: paid in full, a real date not in the future, mileage and keys.
    for (const [change, field] of [
      [{ paid: false }, 'paid'],
      [{ paid: undefined }, 'paid'],
      [{ date: '2026-02-30' }, 'date'],
      [{ date: '2026-12-25' }, 'date'],
      [{ time: '25:00' }, 'time'],
      // 16:00 in Germany now, give or take 5 minutes; the sale was started the day before.
      [{ time: '16:06' }, 'time'],
      [{ date: '2026-12-22' }, 'date'],
      [{ keys: '2,5' }, 'keys'],
      [{ odometerKm: '84,5' }, 'odometerKm'],
      [{ odometerKm: '' }, 'odometerKm'],
      [{ keys: '0' }, 'keys'],
      [{ remarks: 'a\nb\nc\nd\ne\nf\ng\nh\ni' }, 'remarks'],
    ] as const) {
      const refused = await owner.put(`/api/sales/${sale.id}/handover`, { ...entries, ...change });
      expect(refused.statusCode, JSON.stringify(change)).toBe(400);
      expect(fieldsOf(refused), JSON.stringify(change)).toEqual([field]);
    }
    // The buyer cannot enter the seller's side.
    expect((await guest.put(`/api/sales/${sale.id}/handover`, entries)).statusCode).toBe(400);

    // Stored as it reads; the buyer sees it.
    const entered = await owner.put(`/api/sales/${sale.id}/handover`, entries);
    expect(entered.statusCode, entered.body).toBe(200);
    const stored = {
      ...entries,
      odometerKm: '84500',
      documents: ['registrationPart1', 'registrationPart2'],
      remarks: 'Kratzer an der Stoßstange hinten',
    };
    expect(entered.json<PrivateSaleDetail>().handover).toEqual({
      seller: { values: stored, updatedAt: clock.toISOString() },
      buyer: null,
    });
    expect(entered.json<PrivateSaleDetail>().completedAt).toBeNull();
    const first = clock.toISOString();
    const seen = (await guest.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(seen.handover.seller?.values).toEqual(stored);

    // The seller can take it back, e.g. when the money is not there after all; the buyer cannot.
    expect((await guest.delete(`/api/sales/${sale.id}/handover`)).statusCode).toBe(403);
    clock = new Date(clock.getTime() + 60 * 1000);
    const withdrawn = await owner.delete(`/api/sales/${sale.id}/handover`);
    expect(withdrawn.statusCode, withdrawn.body).toBe(200);
    expect(withdrawn.json<PrivateSaleDetail>().handover).toEqual({ seller: null, buyer: null });
    const nothing = await guest.put(`/api/sales/${sale.id}/handover`, {
      version: first,
      note: '',
      received: true,
    });
    expect(errorOf(nothing).message).toContain('noch nicht eingetragen');
    expect(
      (await owner.put(`/api/sales/${sale.id}/handover`, { ...entries, odometerKm: '84.500,-' }))
        .statusCode,
    ).toBe(200);
    const again = (await guest.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(again.handover.seller?.values.odometerKm).toBe('84500');

    // The buyer confirms only what they saw: not after the seller changed it.
    clock = new Date(clock.getTime() + 60 * 1000);
    expect(
      (await owner.put(`/api/sales/${sale.id}/handover`, { ...entries, keys: '1' })).statusCode,
    ).toBe(200);
    const stale = await guest.put(`/api/sales/${sale.id}/handover`, {
      version: first,
      note: '',
      received: true,
    });
    expect(stale.statusCode).toBe(403);
    expect(errorOf(stale).message).toContain('gerade geändert');
    const unconfirmed = await guest.put(`/api/sales/${sale.id}/handover`, {
      version: clock.toISOString(),
      note: '',
    });
    expect(unconfirmed.statusCode).toBe(400);
    expect(fieldsOf(unconfirmed)).toEqual(['received']);

    // With the buyer's confirmation the sale is completed, and deleted 30 days later.
    const version = clock.toISOString();
    clock = new Date(clock.getTime() + 60 * 1000);
    const confirmed = await guest.put(`/api/sales/${sale.id}/handover`, {
      version,
      note: ' Zweiter Schlüssel kommt per Post. ',
      received: true,
    });
    expect(confirmed.statusCode, confirmed.body).toBe(200);
    const done = confirmed.json<PrivateSaleDetail>();
    expect(done.completedAt).toBe(clock.toISOString());
    expect(done.deleteAt).toBe(new Date(clock.getTime() + 30 * DAY_MS).toISOString());
    expect(done.handover.buyer).toEqual({
      values: { note: 'Zweiter Schlüssel kommt per Post.' },
      updatedAt: clock.toISOString(),
    });
    expect(done.handover.seller?.values.keys).toBe('1');

    // After that, nothing changes any more.
    for (const [side, body] of [
      [owner, entries],
      [guest, { version, note: '', received: true }],
    ] as const) {
      const late = await side.put(`/api/sales/${sale.id}/handover`, body);
      expect(late.statusCode).toBe(403);
      expect(errorOf(late).message).toContain('abgeschlossen');
    }
    expect((await owner.put(`/api/sales/${sale.id}/part`, EMPTY_SELLER_PART)).statusCode).toBe(403);

    // The owner can no longer remove the buyer, only delete the whole sale.
    const removal = await owner.delete(`/api/sales/${sale.id}/guest`);
    expect(removal.statusCode).toBe(403);
    expect(errorOf(removal).message).toContain('nur noch ganz löschen');
    expect((await guest.get(`/api/sales/${sale.id}`)).statusCode).toBe(200);

    // A buyer who leaves still takes their part of the contract and their questions along, but
    // the seller's answers and the handover both confirmed stay until the sale is deleted.
    expect((await guest.delete(`/api/sales/${sale.id}/guest`)).statusCode).toBe(204);
    const after = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(after.handover).toEqual(done.handover);
    expect(after.questions.asked).toBeNull();
    expect(after.questions.replies?.values.rust).toMatchObject({ answer: 'no', inContract: true });
    expect((await guest.get(`/api/sales/${sale.id}`)).statusCode).toBe(404);
    expect(after.completedAt).toBe(done.completedAt);
  });

  it('drops the handover entries with a buyer who leaves before confirming, and lets an owning buyer confirm', async () => {
    const entries = {
      date: '2026-12-23',
      time: '08:00',
      odometerKm: '120000',
      keys: '1',
      documents: [],
      remarks: '',
      paid: true,
    };
    // The seller's entries were for the buyer who left.
    const first = await ownerWithSale('seller');
    const buyer = client();
    await buyer.post('/api/sales/invitations/accept', { token: first.token });
    expect(
      (await first.owner.put(`/api/sales/${first.sale.id}/handover`, entries)).statusCode,
    ).toBe(200);
    expect((await first.owner.delete(`/api/sales/${first.sale.id}/guest`)).statusCode).toBe(204);
    const gone = (await first.owner.get(`/api/sales/${first.sale.id}`)).json<PrivateSaleDetail>();
    expect(gone.handover).toEqual({ seller: null, buyer: null });

    // A buyer who started the sale confirms what the invited seller entered.
    const second = await ownerWithSale('buyer');
    const seller = client();
    await seller.post('/api/sales/invitations/accept', { token: second.token });
    const entered = await seller.put(`/api/sales/${second.sale.id}/handover`, entries);
    expect(entered.statusCode, entered.body).toBe(200);
    // The seller's own entries go when the seller leaves.
    expect((await seller.delete(`/api/sales/${second.sale.id}/guest`)).statusCode).toBe(204);
    const left = await second.owner.put(`/api/sales/${second.sale.id}/handover`, {
      version: entered.json<PrivateSaleDetail>().handover.seller?.updatedAt,
      note: '',
      received: true,
    });
    expect(left.statusCode).toBe(403);
    expect(errorOf(left).message).toContain('Verkäufer ist nicht dabei');

    const third = await ownerWithSale('buyer');
    const nextSeller = client();
    await nextSeller.post('/api/sales/invitations/accept', { token: third.token });
    const saved = await nextSeller.put(`/api/sales/${third.sale.id}/handover`, entries);
    const confirmed = await third.owner.put(`/api/sales/${third.sale.id}/handover`, {
      version: saved.json<PrivateSaleDetail>().handover.seller?.updatedAt,
      note: '',
      received: true,
    });
    expect(confirmed.statusCode, confirmed.body).toBe(200);
    expect(confirmed.json<PrivateSaleDetail>().completedAt).toBe(clock.toISOString());
  });

  it('lets each side tick off its steps after the handover and see the other side’s', async () => {
    const { owner, sale, token } = await ownerWithSale('seller');
    const buyer = client();
    expect((await buyer.post('/api/sales/invitations/accept', { token })).statusCode).toBe(200);
    const tick = (who: TestClient, body: object) =>
      who.put(`/api/sales/${sale.id}/checklist`, body);

    // Not before the handover is completed.
    const early = await tick(owner, { step: 'notice', done: true });
    expect(early.statusCode).toBe(403);
    expect(errorOf(early).message).toContain('sobald die Übergabe abgeschlossen ist');

    const entered = await owner.put(`/api/sales/${sale.id}/handover`, {
      date: '2026-12-23',
      time: '08:00',
      odometerKm: '120000',
      keys: '2',
      documents: [],
      remarks: '',
      paid: true,
    });
    expect(entered.statusCode, entered.body).toBe(200);
    const done = await buyer.put(`/api/sales/${sale.id}/handover`, {
      version: entered.json<PrivateSaleDetail>().handover.seller?.updatedAt,
      note: '',
      received: true,
    });
    expect(done.statusCode, done.body).toBe(200);
    expect(done.json<PrivateSaleDetail>().checklist).toEqual({ seller: null, buyer: null });

    // Only a side's own steps, and whether it is done.
    const wrong = await tick(owner, { step: 'registration', done: true });
    expect(wrong.statusCode).toBe(400);
    expect(fieldsOf(wrong)).toEqual(['step']);
    expect(fieldsOf(await tick(owner, { step: 'notice' }))).toEqual(['done']);

    const ticked = await tick(owner, { step: 'notice', done: true });
    expect(ticked.statusCode, ticked.body).toBe(200);
    const firstTick = clock.toISOString();
    expect(ticked.json<PrivateSaleDetail>().checklist.seller?.values).toEqual({
      notice: firstTick,
    });

    // Ticked again later, a step keeps when it was first ticked; the buyer sees the seller's.
    clock = new Date(clock.getTime() + DAY_MS);
    expect((await tick(owner, { step: 'notice', done: true })).statusCode).toBe(200);
    expect((await tick(owner, { step: 'insurance', done: true })).statusCode).toBe(200);
    const seen = (await buyer.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>();
    expect(seen.checklist.seller?.values).toEqual({
      notice: firstTick,
      insurance: clock.toISOString(),
    });
    // Unticked, a step goes.
    const unticked = await tick(owner, { step: 'insurance', done: false });
    expect(unticked.json<PrivateSaleDetail>().checklist.seller?.values).toEqual({
      notice: firstTick,
    });
    // The other side sees only the steps it waits for: not the seller's tax refund.
    const taxed = await tick(owner, { step: 'tax', done: true });
    expect(taxed.json<PrivateSaleDetail>().checklist.seller?.values).toEqual({
      notice: firstTick,
      tax: clock.toISOString(),
    });
    expect(
      (await buyer.get(`/api/sales/${sale.id}`)).json<PrivateSaleDetail>().checklist.seller,
    ).toEqual({ values: { notice: firstTick }, updatedAt: firstTick });

    const buyerTick = await tick(buyer, { step: 'registration', done: true });
    expect(buyerTick.statusCode, buyerTick.body).toBe(200);
    expect(buyerTick.json<PrivateSaleDetail>().checklist.buyer?.values).toEqual({
      registration: clock.toISOString(),
    });
    // Ticking does not move the deletion, still 30 days after the handover, and is not
    // shown as activity.
    expect(buyerTick.json<PrivateSaleDetail>().deleteAt).toBe(
      done.json<PrivateSaleDetail>().deleteAt,
    );
    expect(buyerTick.json<PrivateSaleDetail>().lastActivityAt).toBe(
      done.json<PrivateSaleDetail>().lastActivityAt,
    );

    // A buyer who leaves takes their ticks along; the seller goes on alone.
    expect((await buyer.delete(`/api/sales/${sale.id}/guest`)).statusCode).toBe(204);
    expect((await tick(buyer, { step: 'insurance', done: true })).statusCode).toBe(404);
    const alone = await tick(owner, { step: 'app', done: true });
    expect(alone.statusCode, alone.body).toBe(200);
    expect(alone.json<PrivateSaleDetail>().checklist).toEqual({
      seller: {
        values: { notice: firstTick, tax: clock.toISOString(), app: clock.toISOString() },
        updatedAt: clock.toISOString(),
      },
      buyer: null,
    });
  });

  it('shows a sale to nobody else', async () => {
    const { sale, token } = await ownerWithSale();
    const guest = client();
    await guest.post('/api/sales/invitations/accept', { token });

    const stranger = client();
    await stranger.register();
    expect((await stranger.get(`/api/sales/${sale.id}`)).statusCode).toBe(404);
    expect((await stranger.delete(`/api/sales/${sale.id}/guest`)).statusCode).toBe(404);
    expect((await stranger.post(`/api/sales/${sale.id}/invite`)).statusCode).toBe(404);
    expect((await stranger.delete(`/api/sales/${sale.id}`)).statusCode).toBe(404);
    // A made-up token is no access either.
    const forged = await stranger.request('GET', `/api/sales/${sale.id}`, {
      headers: { cookie: `kc_sale=${'A'.repeat(43)}` },
    });
    expect(forged.statusCode).toBe(404);
    expect((await stranger.get('/api/sales/not-a-uuid')).statusCode).toBe(404);
    // The guest is not the owner: no list and no new link.
    expect((await guest.get('/api/sales')).statusCode).toBe(401);
    expect((await guest.post(`/api/sales/${sale.id}/invite`)).statusCode).toBe(404);
    // Malformed tokens are rejected before any lookup.
    const short = await stranger.post('/api/sales/invitations/accept', { token: 'abc' });
    expect(short.statusCode).toBe(400);
  });

  it('lets the guest leave and the owner invite someone else', async () => {
    const { owner, sale, token } = await ownerWithSale();
    const guest = client();
    await guest.post('/api/sales/invitations/accept', { token });

    const left = await guest.delete(`/api/sales/${sale.id}/guest`);
    expect(left.statusCode).toBe(204);
    // The cookie is cleared, and the old token no longer opens the sale.
    expect(guest.cookie('kc_sale')).toBeUndefined();
    expect((await guest.get(`/api/sales/${sale.id}`)).statusCode).toBe(404);
    const forOwner = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDto>();
    expect(forOwner.counterpart).toBe('none');

    const next = await owner.post(`/api/sales/${sale.id}/invite`);
    expect(next.statusCode).toBe(200);
    const nextToken = tokenOf(next.json<PrivateSaleInvite>().url);
    expect(nextToken).not.toBe(token);
    const second = client();
    expect((await second.post('/api/sales/invitations/accept', { token })).statusCode).toBe(404);
    const joined = await second.post('/api/sales/invitations/accept', { token: nextToken });
    expect(joined.statusCode).toBe(200);

    // The owner removes the guest: the guest's access ends.
    expect((await owner.delete(`/api/sales/${sale.id}/guest`)).statusCode).toBe(204);
    expect((await second.get(`/api/sales/${sale.id}`)).statusCode).toBe(404);
  });

  it('counts each sale, its first guest and its completion for the operator, not with Do Not Track', async () => {
    const counted = async () =>
      (
        await built.services.db.analyticsEvent.findMany({
          where: { name: { startsWith: 'private_sale_' } },
          select: { name: true, props: true },
        })
      ).sort((a, b) => a.name.localeCompare(b.name));
    const { owner, sale, token } = await ownerWithSale('seller');
    const first = client();
    expect((await first.post('/api/sales/invitations/accept', { token })).statusCode).toBe(200);
    // A guest invited after the first one left: the sale had a second side already.
    expect((await first.delete(`/api/sales/${sale.id}/guest`)).statusCode).toBe(204);
    const next = await owner.post(`/api/sales/${sale.id}/invite`);
    const buyer = client();
    const accepted = await buyer.post('/api/sales/invitations/accept', {
      token: tokenOf(next.json<PrivateSaleInvite>().url),
    });
    expect(accepted.statusCode).toBe(200);
    clock = new Date('2026-12-24T15:00:00Z');
    const entered = await owner.put(`/api/sales/${sale.id}/handover`, {
      date: '2026-12-24',
      time: '14:30',
      odometerKm: '84500',
      keys: '2',
      documents: ['registrationPart1'],
      remarks: '',
      paid: true,
    });
    expect(entered.statusCode, entered.body).toBe(200);
    const confirmed = await buyer.put(`/api/sales/${sale.id}/handover`, {
      version: entered.json<PrivateSaleDetail>().handover.seller?.updatedAt,
      note: '',
      received: true,
    });
    expect(confirmed.statusCode, confirmed.body).toBe(200);

    // With Do Not Track or Global Privacy Control, neither side is counted.
    const quiet = client();
    await quiet.register();
    const quietSale = await quiet.post(
      '/api/sales',
      { side: 'buyer', label: 'Opel Corsa' },
      { dnt: '1' },
    );
    expect(quietSale.statusCode).toBe(201);
    const quietGuest = await client().post(
      '/api/sales/invitations/accept',
      { token: tokenOf(quietSale.json<PrivateSaleCreated>().invite.url) },
      { 'sec-gpc': '1' },
    );
    expect(quietGuest.statusCode).toBe(200);

    await eventually(counted, (rows) => rows.length >= 3);
    // Time for anything counted by mistake to arrive.
    await new Promise((resolve) => setTimeout(resolve, 100));
    // Without anything about the sale or the people in it.
    expect(await counted()).toEqual([
      { name: 'private_sale_completed', props: null },
      { name: 'private_sale_created', props: null },
      { name: 'private_sale_joined', props: null },
    ]);
  });

  it('replaces an unused link and lets links expire', async () => {
    const { owner, sale, token } = await ownerWithSale();
    const replaced = (await owner.post(`/api/sales/${sale.id}/invite`)).json<PrivateSaleInvite>();
    expect((await client().post('/api/sales/invitations/preview', { token })).statusCode).toBe(404);

    clock = new Date(start.getTime() + 14 * DAY_MS + 1000);
    const late = await client().post('/api/sales/invitations/accept', {
      token: tokenOf(replaced.url),
    });
    expect(late.statusCode).toBe(404);
    const forOwner = (await owner.get(`/api/sales/${sale.id}`)).json<PrivateSaleDto>();
    expect(forOwner).toMatchObject({ counterpart: 'none', inviteExpiresAt: null });
  });

  it('is deleted only by its owner', async () => {
    const { owner, sale, token } = await ownerWithSale();
    const guest = client();
    await guest.post('/api/sales/invitations/accept', { token });
    const refused = await guest.delete(`/api/sales/${sale.id}`);
    expect(refused.statusCode).toBe(403);
    expect(errorOf(refused).message).toContain('verlassen');

    expect((await owner.delete(`/api/sales/${sale.id}`)).statusCode).toBe(204);
    expect((await owner.get(`/api/sales/${sale.id}`)).statusCode).toBe(404);
    expect(guest.cookie('kc_sale')).toBeDefined();
    expect((await guest.get(`/api/sales/${sale.id}`)).statusCode).toBe(404);
    // The guest's cookie has no use any more and is cleared.
    expect(guest.cookie('kc_sale')).toBeUndefined();
  });

  it('limits open sales per account', async () => {
    const owner = client();
    const account = await owner.register();
    for (let i = 0; i < 10; i++) {
      const response = await owner.post('/api/sales', { side: 'seller', label: `Auto ${i + 1}` });
      expect(response.statusCode).toBe(201);
    }
    const eleventh = await owner.post('/api/sales', { side: 'seller', label: 'Auto 11' });
    expect(eleventh.statusCode).toBe(403);
    // Not a plan limit: no offer of Pro.
    expect(errorOf(eleventh).code).toBe('FORBIDDEN');
    expect(errorOf(eleventh).message).toContain('bis zu 10 offene Käufe');
    // Completed sales do not count.
    const first = await built.services.db.privateSale.findFirstOrThrow({
      where: { ownerId: account.id },
    });
    await built.services.db.privateSale.update({
      where: { id: first.id },
      data: { completedAt: clock },
    });
    expect((await owner.post('/api/sales', { side: 'seller', label: 'Auto 11' })).statusCode).toBe(
      201,
    );
    // Nor those past their deletion date, also before the maintenance removes them.
    expect((await owner.post('/api/sales', { side: 'seller', label: 'Auto 12' })).statusCode).toBe(
      403,
    );
    const second = await built.services.db.privateSale.findFirstOrThrow({
      where: { ownerId: account.id, completedAt: null },
    });
    await built.services.db.privateSale.update({
      where: { id: second.id },
      data: { lastActivityAt: new Date(clock.getTime() - 91 * DAY_MS) },
    });
    expect((await owner.post('/api/sales', { side: 'seller', label: 'Auto 12' })).statusCode).toBe(
      201,
    );
  });

  it('deletes sales 30 days after completion, at the latest 90 days after the last change', async () => {
    const db = built.services.db;
    const owner = client();
    const account = await owner.register();
    const at = (days: number) => new Date(start.getTime() - days * DAY_MS);
    const make = (label: string, data: { completedAt?: Date; lastActivityAt: Date }) =>
      db.privateSale.create({ data: { ownerId: account.id, ownerSide: 'seller', label, ...data } });
    const recent = await make('recent', { lastActivityAt: at(89) });
    const completedRecently = await make('completed recently', {
      completedAt: at(29),
      lastActivityAt: at(29),
    });
    const completedLongAgo = await make('completed long ago', {
      completedAt: at(31),
      lastActivityAt: at(2),
    });
    const inactive = await make('inactive', { lastActivityAt: at(91) });

    // Past the date they are gone at once, also before the maintenance run.
    for (const sale of [completedLongAgo, inactive])
      expect((await owner.get(`/api/sales/${sale.id}`)).statusCode).toBe(404);
    const listed = (await owner.get('/api/sales')).json<{ items: PrivateSaleDto[] }>();
    expect(listed.items.map((item) => item.id).sort()).toEqual(
      [recent.id, completedRecently.id].sort(),
    );

    const report = await runMaintenance(db, { now: start, anonRetentionDays: 90 });
    expect(report.privateSales).toBe(2);
    const left = await db.privateSale.findMany({ orderBy: { label: 'asc' } });
    expect(left.map((row) => row.id).sort()).toEqual([recent.id, completedRecently.id].sort());

    // The date shown to both sides is the same one.
    const shown = (await owner.get(`/api/sales/${completedRecently.id}`)).json<PrivateSaleDto>();
    expect(shown.deleteAt).toBe(new Date(at(29).getTime() + 30 * DAY_MS).toISOString());
  });

  it('goes with the owner’s account', async () => {
    const { owner, sale } = await ownerWithSale();
    const deleted = await owner.delete('/api/account', { password: PASSWORD });
    expect(deleted.statusCode).toBe(204);
    expect(await built.services.db.privateSale.count({ where: { id: sale.id } })).toBe(0);
  });
});

describe('Privatkauf-Begleiter switched off', () => {
  let built: BuiltApp;

  beforeAll(async () => {
    built = await createTestApp({ PRIVATE_SALE_ENABLED: 'false' });
  });
  afterAll(() => built.app.close());

  it('has no routes and says so in the public configuration', async () => {
    const visitor = new TestClient(built.app);
    await visitor.register();
    expect(
      (await visitor.post('/api/sales', { side: 'seller', label: 'VW Golf' })).statusCode,
    ).toBe(404);
    expect((await visitor.get('/api/sales')).statusCode).toBe(404);
    const config = (await visitor.get('/api/config')).json<PublicConfig>();
    expect(config.features.privateSale).toBe(false);
  });
});
