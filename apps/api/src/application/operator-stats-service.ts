import {
  ANALYTICS_EVENTS,
  CONCEPT_CHANNELS,
  CONCEPT_EVENTS,
  CONCEPT_PAGES,
  germanDay,
  type AnalyticsEventName,
  type OperatorStatKey,
  type OperatorStatsResponse,
} from '@kaufcheck/shared';
import type { Db } from '../infrastructure/db/client';

const PRIVATE_SALE_EVENTS = [
  'private_sale_created',
  'private_sale_joined',
  'private_sale_completed',
] as const satisfies readonly AnalyticsEventName[];

/** Weeks shown, the current one included: about 90 days. */
export const OPERATOR_STATS_WEEKS = 13;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day `days` after `day` (both YYYY-MM-DD). */
function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday of the week `day` falls in. */
function mondayOf(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/**
 * The operator's numbers: how often each analytics event was counted, and how many accounts
 * were created, per week in German time. Counts only; no event or account is listed.
 */
export class OperatorStatsService {
  constructor(
    private readonly db: Db,
    private readonly now: () => Date,
    private readonly analyticsEnabled: boolean,
  ) {}

  async weekly(): Promise<OperatorStatsResponse> {
    const firstMonday = addDays(mondayOf(germanDay(this.now())), -7 * (OPERATOR_STATS_WEEKS - 1));
    const weeks = Array.from({ length: OPERATOR_STATS_WEEKS }, (_, index) =>
      addDays(firstMonday, 7 * index),
    );
    // A day early in UTC, a plain comparison an index can serve; the exact cut is German time.
    const roughly = new Date(Date.parse(`${firstMonday}T00:00:00Z`) - DAY_MS);
    const names = [...ANALYTICS_EVENTS];

    const [events, accounts, concepts, sales] = await Promise.all([
      this.db.$queryRaw<{ name: string; day: string; count: number }[]>`
        SELECT name,
               to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Berlin', 'YYYY-MM-DD') AS day,
               count(*)::int AS count
        FROM "AnalyticsEvent"
        WHERE name = ANY(${names})
          AND "createdAt" >= ${roughly}
          AND ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Berlin' >= CAST(${firstMonday} AS date)
        GROUP BY 1, 2`,
      this.db.$queryRaw<{ day: string; count: number }[]>`
        SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Berlin', 'YYYY-MM-DD') AS day,
               count(*)::int AS count
        FROM "User"
        WHERE "createdAt" >= ${roughly}
          AND ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Berlin' >= CAST(${firstMonday} AS date)
        GROUP BY 1`,
      // The test pages count from their first visit on, not only in these weeks.
      this.db.$queryRaw<{ name: string; path: string; channel: string; count: number }[]>`
        SELECT name, props->>'path' AS path, props->>'channel' AS channel, count(*)::int AS count
        FROM "AnalyticsEvent"
        WHERE name = ANY(${[...CONCEPT_EVENTS]})
          AND props->>'path' = ANY(${[...CONCEPT_PAGES]})
        GROUP BY 1, 2, 3`,
      // So does the shared sale: Schwelle 2 counts from the first sale on.
      this.db.$queryRaw<{ name: string; count: number }[]>`
        SELECT name, count(*)::int AS count
        FROM "AnalyticsEvent"
        WHERE name = ANY(${[...PRIVATE_SALE_EVENTS]})
        GROUP BY 1`,
    ]);
    const saleCount = (name: (typeof PRIVATE_SALE_EVENTS)[number]) =>
      sales.find((row) => row.name === name)?.count ?? 0;

    const keys: OperatorStatKey[] = [...ANALYTICS_EVENTS, 'registrations'];
    const perWeek = new Map(keys.map((key) => [key, weeks.map(() => 0)]));
    const add = (key: string, day: string, count: number) => {
      const counts = perWeek.get(key as OperatorStatKey);
      const week = weeks.indexOf(mondayOf(day));
      // Events no longer in the list (renamed or removed) are not shown.
      if (counts && week >= 0) counts[week] = (counts[week] ?? 0) + count;
    };
    for (const row of events) add(row.name, row.day, row.count);
    for (const row of accounts) add('registrations', row.day, row.count);

    const conceptRows = CONCEPT_PAGES.flatMap((path) =>
      CONCEPT_CHANNELS.map((channel) => {
        const count = (name: string) =>
          concepts
            .filter((row) => row.name === name && row.path === path && row.channel === channel)
            .reduce((sum, row) => sum + row.count, 0);
        return {
          path,
          channel,
          views: count('concept_page_view'),
          clicks: count('concept_start_clicked'),
        };
      }),
    );

    return {
      weeks,
      rows: keys.map((key) => {
        const counts = perWeek.get(key) ?? [];
        return { key, total: counts.reduce((sum, count) => sum + count, 0), perWeek: counts };
      }),
      concepts: conceptRows,
      privateSale: {
        created: saleCount('private_sale_created'),
        joined: saleCount('private_sale_joined'),
        completed: saleCount('private_sale_completed'),
      },
      analytics: this.analyticsEnabled,
    };
  }
}
