import type { OperatorStatsResponse } from '@kaufcheck/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPERATOR_STATS_WEEKS } from '../src/application/operator-stats-service';
import type { BuiltApp } from '../src/app';
import { createTestApp, resetDatabase, TestClient } from './helpers';

describe("the operator's numbers", () => {
  let built: BuiltApp;

  beforeAll(async () => {
    // A Thursday; the current week started on Monday, 14 December.
    built = await createTestApp(
      { OPERATOR_EMAILS: 'betreiber@example.com' },
      { now: () => new Date('2026-12-17T10:00:00Z') },
    );
  });
  beforeEach(() => resetDatabase(built.services.db));
  afterAll(() => built.app.close());

  const stats = async (client: TestClient) => {
    const response = await client.get('/api/operator/stats');
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('private, no-store');
    return response.json<OperatorStatsResponse>();
  };
  const row = (result: OperatorStatsResponse, key: string) =>
    result.rows.find((item) => item.key === key);

  it('is there for the operator only', async () => {
    const anonymous = new TestClient(built.app);
    expect((await anonymous.get('/api/operator/stats')).statusCode).toBe(404);
    const visitor = new TestClient(built.app);
    await visitor.register();
    expect((await visitor.get('/api/operator/stats')).statusCode).toBe(404);
    const operator = new TestClient(built.app);
    await operator.register('betreiber@example.com');
    expect((await stats(operator)).analytics).toBe(true);
  });

  it('counts events and new accounts per week in German time', async () => {
    const operator = new TestClient(built.app);
    await operator.register('betreiber@example.com');
    const db = built.services.db;
    await db.analyticsEvent.createMany({
      data: [
        // 00:30 on Monday in Berlin, still Sunday in UTC: the current week.
        { name: 'landing_page_view', createdAt: new Date('2026-12-13T23:30:00Z') },
        // 23:59 on Sunday in Berlin: the week before.
        { name: 'landing_page_view', createdAt: new Date('2026-12-13T22:59:00Z') },
        { name: 'landing_page_view', createdAt: new Date('2026-12-08T12:00:00Z') },
        // The first week starts on 21 September, 00:00 in summer time.
        { name: 'listing_analysis_started', createdAt: new Date('2026-09-20T22:10:00Z') },
        // Before it: not counted.
        { name: 'listing_analysis_started', createdAt: new Date('2026-09-20T21:59:00Z') },
        // An event that is no longer in the list.
        { name: 'retired_event', createdAt: new Date('2026-12-15T12:00:00Z') },
      ],
    });
    await db.user.updateMany({ data: { createdAt: new Date('2026-12-16T09:00:00Z') } });

    const result = await stats(operator);
    expect(result.weeks).toHaveLength(OPERATOR_STATS_WEEKS);
    expect(result.weeks[0]).toBe('2026-09-21');
    expect(result.weeks.at(-1)).toBe('2026-12-14');

    const zeros = (count: number) => Array.from({ length: count }, () => 0);
    expect(row(result, 'landing_page_view')).toEqual({
      key: 'landing_page_view',
      total: 3,
      perWeek: [...zeros(11), 2, 1],
    });
    expect(row(result, 'listing_analysis_started')?.perWeek).toEqual([1, ...zeros(12)]);
    expect(row(result, 'registrations')).toEqual({
      key: 'registrations',
      total: 1,
      perWeek: [...zeros(12), 1],
    });
    expect(row(result, 'chat_message_sent')?.total).toBe(0);
    expect(result.rows.some((item) => item.key === ('retired_event' as never))).toBe(false);
  });

  it('counts the shared sale since the first sale, for Schwelle 2', async () => {
    const operator = new TestClient(built.app);
    await operator.register('betreiber@example.com');
    expect((await stats(operator)).privateSale).toEqual({ created: 0, joined: 0, completed: 0 });
    await built.services.db.analyticsEvent.createMany({
      data: [
        { name: 'private_sale_created', createdAt: new Date('2026-12-16T09:00:00Z') },
        // Long before the 13 weeks: still counted.
        { name: 'private_sale_created', createdAt: new Date('2026-03-02T09:00:00Z') },
        { name: 'private_sale_created', createdAt: new Date('2026-12-17T09:00:00Z') },
        { name: 'private_sale_joined', createdAt: new Date('2026-12-16T10:00:00Z') },
        { name: 'private_sale_joined', createdAt: new Date('2026-12-17T09:30:00Z') },
        { name: 'private_sale_completed', createdAt: new Date('2026-12-17T09:45:00Z') },
      ],
    });
    const result = await stats(operator);
    expect(result.privateSale).toEqual({ created: 3, joined: 2, completed: 1 });
    // The weekly table shows them too, within its 13 weeks.
    expect(row(result, 'private_sale_created')?.total).toBe(2);
  });

  it('counts visits and starts of the test pages per channel, since the test began', async () => {
    const operator = new TestClient(built.app);
    await operator.register('betreiber@example.com');
    const db = built.services.db;
    const view = (path: string, channel: string, createdAt = new Date('2026-12-16T09:00:00Z')) => ({
      name: 'concept_page_view',
      props: { path, channel },
      createdAt,
    });
    await db.analyticsEvent.createMany({
      data: [
        view('/privat-kaufen-verkaufen', 'forum'),
        // Long before the 13 weeks: still part of the test.
        view('/privat-kaufen-verkaufen', 'forum', new Date('2026-03-02T09:00:00Z')),
        view('/privat-kaufen-verkaufen', 'direkt'),
        {
          name: 'concept_start_clicked',
          props: { path: '/privat-kaufen-verkaufen', channel: 'forum' },
        },
        // Not a test page (any more), or no channel this page knows: not counted.
        view('/auto-verkaufen', 'forum'),
        view('/e-auto-akku', 'forum'),
        view('/privat-kaufen-verkaufen', 'newsletter'),
        { name: 'concept_page_view', props: { path: '/privat-kaufen-verkaufen' } },
      ],
    });
    // The page sends its visits itself; a visit of another page or channel is not stored.
    const visitor = new TestClient(built.app);
    for (const path of ['/kaufvertrag', '/e-auto-akku']) {
      const foreign = await visitor.post('/api/events', {
        name: 'concept_page_view',
        props: { path, channel: 'forum' },
      });
      expect(foreign.statusCode).toBe(204);
    }
    const sent = await visitor.post('/api/events', {
      name: 'concept_page_view',
      props: { path: '/privat-kaufen-verkaufen', channel: 'anzeige' },
    });
    expect(sent.statusCode).toBe(204);
    const sentVisits = () =>
      db.analyticsEvent.count({
        where: {
          AND: [
            { props: { path: ['path'], equals: '/privat-kaufen-verkaufen' } },
            { props: { path: ['channel'], equals: 'anzeige' } },
          ],
        },
      });
    await vi.waitFor(async () => expect(await sentVisits()).toBe(1));
    // Events are written in the background: give a wrongly accepted one time to land.
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(await db.analyticsEvent.count()).toBe(9);
    expect(
      await db.analyticsEvent.count({
        where: { props: { path: ['path'], equals: '/kaufvertrag' } },
      }),
    ).toBe(0);
    expect(
      await db.analyticsEvent.count({
        where: { props: { path: ['path'], equals: '/e-auto-akku' } },
      }),
    ).toBe(1);

    const { concepts } = await stats(operator);
    expect(concepts).toHaveLength(4);
    const at = (path: string, channel: string) =>
      concepts.find((item) => item.path === path && item.channel === channel);
    expect(at('/privat-kaufen-verkaufen', 'forum')).toEqual({
      path: '/privat-kaufen-verkaufen',
      channel: 'forum',
      views: 2,
      clicks: 1,
    });
    expect(at('/privat-kaufen-verkaufen', 'direkt')).toMatchObject({ views: 1, clicks: 0 });
    expect(at('/privat-kaufen-verkaufen', 'anzeige')).toMatchObject({ views: 1, clicks: 0 });
    expect(at('/privat-kaufen-verkaufen', 'social')).toMatchObject({ views: 0, clicks: 0 });
    expect(at('/e-auto-akku', 'forum')).toBeUndefined();
  });
});
