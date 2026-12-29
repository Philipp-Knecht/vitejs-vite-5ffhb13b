import { z } from 'zod';
import { PrivateSaleChecklistSchema } from './private-sale-checklist';
import { PrivateSalePartsSchema } from './private-sale-contract';
import { PrivateSaleHandoverSchema } from './private-sale-handover';
import { PrivateSaleQuestionsSchema } from './private-sale-questions';

/**
 * Privatkauf-Begleiter: a private car sale that seller and buyer go through
 * together. One side starts it with an account and invites the other by link;
 * the other side needs no account. The reasons are in DECISIONS.md.
 */

export const SALE_SIDES = ['seller', 'buyer'] as const;
export type SaleSide = (typeof SALE_SIDES)[number];

export const otherSide = (side: SaleSide): SaleSide => (side === 'seller' ? 'buyer' : 'seller');

/** Sales an account may have open at the same time (completed ones do not count). */
export const PRIVATE_SALE_MAX_OPEN = 10;

/**
 * Schwelle 2 of the roadmap: enough sales created, enough with a second side, enough
 * completed handovers.
 */
export const PRIVATE_SALE_THRESHOLDS = { created: 30, joinedRate: 0.3, completed: 10 } as const;

export function privateSalePassed(created: number, joined: number, completed: number): boolean {
  return (
    created >= PRIVATE_SALE_THRESHOLDS.created &&
    joined / created >= PRIVATE_SALE_THRESHOLDS.joinedRate &&
    completed >= PRIVATE_SALE_THRESHOLDS.completed
  );
}
/** Days an invitation link stays valid. */
export const PRIVATE_SALE_INVITE_DAYS = 14;
/** A sale is deleted this many days after it was completed … */
export const PRIVATE_SALE_DAYS_AFTER_COMPLETION = 30;
/** … and at the latest this many days after the last change by either side. */
export const PRIVATE_SALE_DAYS_AFTER_ACTIVITY = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

/** When the sale and everything in it is deleted. */
export function privateSaleDeleteAt(completedAt: Date | null, lastActivityAt: Date): Date {
  const afterActivity = lastActivityAt.getTime() + PRIVATE_SALE_DAYS_AFTER_ACTIVITY * DAY_MS;
  if (!completedAt) return new Date(afterActivity);
  const afterCompletion = completedAt.getTime() + PRIVATE_SALE_DAYS_AFTER_COMPLETION * DAY_MS;
  return new Date(Math.min(afterActivity, afterCompletion));
}

/**
 * The page an invitation opens. The token goes in the fragment, so it never
 * reaches server logs or, as a referrer, other sites.
 */
export const PRIVATE_SALE_INVITE_PATH = '/kauf/einladung';
export const privateSaleInviteUrl = (siteUrl: string, token: string) =>
  `${siteUrl}${PRIVATE_SALE_INVITE_PATH}#${token}`;

/**
 * Control and invisible formatting characters (e.g. right-to-left overrides): the
 * other side sees the text, so it must read as typed.
 */
const HIDDEN = /[\p{Cc}\p{Cf}\u2028\u2029]/u;

const lineOfText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Bitte höchstens ${max} Zeichen.`)
    .refine(
      (value) => !HIDDEN.test(value),
      'Bitte alles in eine Zeile schreiben, ohne unsichtbare Zeichen.',
    );

/**
 * Links, e-mail addresses and phone numbers: the label is shown on KaufCheck's own pages
 * before anyone joins, so it must not lend them a payment address or a contact.
 */
const CONTACT =
  /:\/\/|\bwww\.|@|\b[\p{L}\p{N}-]+\.(?:de|com|net|org|eu|info|shop|store|site|online|live|click|app|io|me|co|top|xyz|at|ch|nl|pl)\b|(?:\+|\b00)\s?\d{2}(?:[\s/-]?\d){6,}|\b0\d{2,5}(?:[\s/-]?\d){5,}/iu;

export const PrivateSaleCreateSchema = z.object({
  side: z.enum(SALE_SIDES, 'Bitte wähle, ob du verkaufst oder kaufst.'),
  /** What both sides see as the sale's name, e.g. "VW Golf 7". */
  label: lineOfText(60)
    .pipe(z.string().min(2, 'Bitte gib an, um welches Auto es geht, etwa „VW Golf 7“.'))
    .refine(
      (value) => !CONTACT.test(value),
      'Bitte nenn nur das Auto, ohne Links, E-Mail-Adressen oder Telefonnummern.',
    ),
});
export type PrivateSaleCreate = z.infer<typeof PrivateSaleCreateSchema>;

export const PrivateSaleDtoSchema = z.object({
  id: z.string(),
  label: z.string(),
  /** The side of whoever asks. */
  you: z.enum(SALE_SIDES),
  /** `owner` started the sale (with an account), `guest` joined by link. */
  access: z.enum(['owner', 'guest']),
  /** The other side: not invited (or the link expired), invited, or joined. */
  counterpart: z.enum(['none', 'invited', 'joined']),
  /** Only for the owner, while an invitation is open. */
  inviteExpiresAt: z.string().nullable(),
  createdAt: z.string(),
  lastActivityAt: z.string(),
  completedAt: z.string().nullable(),
  deleteAt: z.string(),
});
export type PrivateSaleDto = z.infer<typeof PrivateSaleDtoSchema>;

/** One sale with what both sides filled in: the contract, the questions and their answers. */
export const PrivateSaleDetailSchema = PrivateSaleDtoSchema.extend({
  parts: PrivateSalePartsSchema,
  questions: PrivateSaleQuestionsSchema,
  handover: PrivateSaleHandoverSchema,
  checklist: PrivateSaleChecklistSchema,
});
export type PrivateSaleDetail = z.infer<typeof PrivateSaleDetailSchema>;

export const PrivateSalesResponseSchema = z.object({
  items: z.array(PrivateSaleDtoSchema),
  limit: z.number().int().nonnegative(),
});
export type PrivateSalesResponse = z.infer<typeof PrivateSalesResponseSchema>;

/** An invitation link: shown once, only its hash is stored. */
export const PrivateSaleInviteSchema = z.object({ url: z.string(), expiresAt: z.string() });
export type PrivateSaleInvite = z.infer<typeof PrivateSaleInviteSchema>;

export const PrivateSaleCreatedSchema = z.object({
  sale: PrivateSaleDetailSchema,
  invite: PrivateSaleInviteSchema,
});
export type PrivateSaleCreated = z.infer<typeof PrivateSaleCreatedSchema>;

export const PrivateSaleInviteTokenSchema = z.object({
  token: z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/, 'Dieser Einladungslink ist unvollständig. Öffne ihn bitte neu.'),
});
export type PrivateSaleInviteToken = z.infer<typeof PrivateSaleInviteTokenSchema>;

export const PrivateSaleInvitePreviewSchema = z.object({
  label: z.string(),
  /** The side the invited person takes. */
  you: z.enum(SALE_SIDES),
  expiresAt: z.string(),
  /** The link was opened with the account that started the sale. */
  own: z.boolean(),
});
export type PrivateSaleInvitePreview = z.infer<typeof PrivateSaleInvitePreviewSchema>;

export const PrivateSaleJoinedSchema = z.object({ id: z.string() });
export type PrivateSaleJoined = z.infer<typeof PrivateSaleJoinedSchema>;
