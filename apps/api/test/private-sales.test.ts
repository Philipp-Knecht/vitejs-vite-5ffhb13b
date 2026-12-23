import type {
  PrivateSaleCreated,
  PrivateSaleDto,
  PrivateSaleInvite,
  PrivateSaleInvitePreview,
  PrivateSalesResponse,
  PublicConfig,
} from '@kaufcheck/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { BuiltApp } from '../src/app';
import { runMaintenance } from '../src/application/maintenance';
import { sha256 } from '../src/lib/crypto';
import { createTestApp, errorOf, PASSWORD, resetDatabase, TestClient } from './helpers';

const DAY_MS = 24 * 60 * 60 * 1000;
const tokenOf = (url: string) => new URL(url).hash.slice(1);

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
    await make('completed long ago', { completedAt: at(31), lastActivityAt: at(2) });
    await make('inactive', { lastActivityAt: at(91) });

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
