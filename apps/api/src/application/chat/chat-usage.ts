import { createHmac } from 'node:crypto';
import { germanDay, type ChatUsage } from '@kaufcheck/shared';
import { isUniqueViolation, type Db } from '../../infrastructure/db/client';
import { AppError } from '../../lib/errors';
import { blockOf, subscriberOf } from '../../lib/network';
import { usageSubject, type Actor } from '../actor';

export interface ChatLimits {
  dailyFree: number;
  dailyPro: number;
  /** All messages of all visitors per day, to cap the costs. */
  dailyTotal: number;
  /** Messages per internet connection and day without an account (accounts get more, Pro none). */
  dailyPerAddress: number;
}

export interface ChatReservation {
  usage: ChatUsage;
  /** Gives the message back, when no answer came. */
  release(): Promise<void>;
}

type UsageKey = { subjectType: string; subjectId: string; day: string };

const ALL = { subjectType: 'all', subjectId: 'all' } as const;

/** Free accounts count per connection too (no e-mail confirmation needed), with more room. */
const ACCOUNT_FACTOR = 2;
/**
 * The share of the daily total one IPv6 /48 may take, for visitors and for
 * accounts each: together never more than 60 % of the day, also when the
 * total is raised.
 */
const BLOCK_SHARE = 0.3;

/** The German day after `day`, „YYYY-MM-DD“. */
function nextDay(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Chat messages per visitor (or account) and German day, plus one count for
 * everybody. A single conditional UPDATE per count keeps parallel requests
 * within the limits. Nothing of the conversation is stored.
 */
export class ChatUsageService {
  constructor(
    private readonly db: Db,
    private readonly limits: ChatLimits,
    /** Turns addresses into keyed hashes: the table never holds an address. */
    private readonly secret: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private addressKey(id: string, day: string) {
    const key = createHmac('sha256', this.secret).update('kaufcheck chat address').digest();
    const subjectId = createHmac('sha256', key).update(`${day}|${id}`).digest('hex').slice(0, 32);
    return { subjectType: 'address', subjectId, day };
  }

  limitFor(actor: Actor): number {
    return actor.plan === 'pro' ? this.limits.dailyPro : this.limits.dailyFree;
  }

  /** Counts `units` (a message with a photo counts more), all or nothing. */
  private async take(key: UsageKey, limit: number, units: number): Promise<number | null> {
    try {
      await this.db.chatUsage.upsert({
        where: { subjectType_subjectId_day: key },
        create: { ...key, count: 0 },
        update: {},
      });
    } catch (error) {
      // A parallel request created the row first – that is fine.
      if (!isUniqueViolation(error)) throw error;
    }
    const updated = await this.db.chatUsage.updateMany({
      where: { ...key, count: { lte: limit - units } },
      data: { count: { increment: units } },
    });
    if (updated.count === 0) return null;
    const row = await this.db.chatUsage.findUnique({
      where: { subjectType_subjectId_day: key },
      select: { count: true },
    });
    return row?.count ?? units;
  }

  private async give(key: UsageKey, units: number) {
    await this.db.chatUsage.updateMany({
      where: { ...key, count: { gte: units } },
      data: { count: { decrement: units } },
    });
  }

  /** What is counted today for `key` so far. */
  private async counted(key: UsageKey): Promise<number> {
    const row = await this.db.chatUsage.findUnique({
      where: { subjectType_subjectId_day: key },
      select: { count: true },
    });
    return row?.count ?? 0;
  }

  /**
   * A photo refused by a shared limit (the connection's, or all of them) that still has room
   * for a message without it: said so, as for the own count.
   */
  private async photoOnly(key: UsageKey, limit: number, units: number): Promise<AppError | null> {
    if (units <= 1 || (await this.counted(key)) >= limit) return null;
    return new AppError('USAGE_LIMIT_REACHED', {
      message: `Eine Nachricht mit Foto zählt wie ${units} Nachrichten, dafür reicht es heute nicht mehr. Schick deine Frage ohne Foto – morgen geht es wieder mit Foto.`,
      internalReason: 'chat_photo_over_shared_limit',
    });
  }

  /** Counts one message, `units` times for one that costs more (a photo). */
  async reserve(actor: Actor, address: string, units = 1): Promise<ChatReservation> {
    const subject = usageSubject(actor);
    if (!subject) throw new AppError('INTERNAL_ERROR', { internalReason: 'chat_without_subject' });
    const day = germanDay(this.now());
    const limit = this.limitFor(actor);
    const own = { ...subject, day };
    const resetsOn = nextDay(day);

    const used = await this.take(own, limit, units);
    if (used === null) {
      // Room for a message without the photo: say so, it is not used up.
      const counted = units > 1 ? await this.counted(own) : limit;
      if (counted < limit) {
        throw new AppError('USAGE_LIMIT_REACHED', {
          message: `Eine Nachricht mit Foto zählt wie ${units} Nachrichten, heute hast du nur noch ${limit - counted}. Schick deine Frage ohne Foto – morgen geht es wieder mit Foto.`,
          details: { limit, used: counted, resetsAt: resetsOn },
          internalReason: 'chat_photo_over_limit',
        });
      }
      throw new AppError('USAGE_LIMIT_REACHED', {
        message:
          actor.plan === 'pro'
            ? `Du hast heute schon ${limit} Nachrichten an den Assistenten geschickt. Morgen geht es weiter.`
            : `Du hast heute schon ${limit} Nachrichten an den Assistenten geschickt. Morgen geht es weiter – mit KaufCheck Pro sind es ${this.limits.dailyPro} am Tag. Alle Rechner und die Inseratsprüfung funktionieren auch ohne Assistent.`,
        details: { limit, used: limit, resetsAt: resetsOn },
      });
    }
    // A client that drops its cookie (or signs up again) is a new visitor each time; its
    // connection is not. Visitors and accounts count apart, so a shared network (office,
    // mobile carrier) leaves room for accounts; Pro is never limited by the connection.
    const taken: UsageKey[] = [own];
    const giveBack = () => Promise.all(taken.map((key) => this.give(key, units)));
    const perConnection = this.limits.dailyPerAddress;
    const subscriber = subscriberOf(address);
    const block = blockOf(address);
    const blockLimit = Math.floor(this.limits.dailyTotal * BLOCK_SHARE);
    const connectionLimits =
      actor.plan === 'pro'
        ? []
        : [
            actor.userId
              ? { id: `account|${subscriber}`, limit: perConnection * ACCOUNT_FACTOR }
              : { id: `visitor|${subscriber}`, limit: perConnection },
            // Apart for accounts too, so the way out the message offers really is one.
            ...(block
              ? [
                  actor.userId
                    ? {
                        id: `account-block|${block}`,
                        limit: Math.max(perConnection * ACCOUNT_FACTOR, blockLimit),
                      }
                    : { id: `visitor-block|${block}`, limit: Math.max(perConnection, blockLimit) },
                ]
              : []),
          ];
    for (const { id, limit: connectionLimit } of connectionLimits) {
      const key = this.addressKey(id, day);
      if ((await this.take(key, connectionLimit, units)) !== null) {
        taken.push(key);
        continue;
      }
      await giveBack();
      const photo = await this.photoOnly(key, connectionLimit, units);
      if (photo) throw photo;
      throw new AppError('USAGE_LIMIT_REACHED', {
        message: actor.userId
          ? 'Von deinem Internetanschluss kamen heute schon sehr viele Nachrichten an den Assistenten. Morgen geht es weiter; alle Rechner und die Inseratsprüfung funktionieren auch ohne Assistent.'
          : 'Von deinem Internetanschluss kamen heute schon sehr viele Nachrichten an den Assistenten. Mit einem kostenlosen Konto zählen deine Nachrichten getrennt; sonst geht es morgen weiter. Alle Rechner und die Inseratsprüfung funktionieren auch ohne Assistent.',
        internalReason: 'chat_daily_per_address',
      });
    }
    const all = { ...ALL, day };
    if ((await this.take(all, this.limits.dailyTotal, units)) === null) {
      await giveBack();
      const photo = await this.photoOnly(all, this.limits.dailyTotal, units);
      if (photo) throw photo;
      throw new AppError('SERVICE_UNAVAILABLE', {
        message:
          'Der Assistent hat für heute sein Limit erreicht. Morgen geht es weiter; alle Rechner und die Inseratsprüfung funktionieren wie gewohnt.',
        internalReason: 'chat_daily_total',
      });
    }
    return {
      usage: { used, limit, resetsOn },
      release: async () => {
        await giveBack();
        await this.give(all, units);
      },
    };
  }
}
