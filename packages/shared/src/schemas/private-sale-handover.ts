import { z } from 'zod';
import { cleanText, CONTRACT_DOCUMENTS, isDate, parseWholeNumber } from '../sale-contract';
import { LONE_SURROGATE } from './private-sale-contract';

/**
 * The handover of a shared private sale, without photos: the seller enters what is handed
 * over and confirms that the price was paid in full; the buyer confirms receiving it. With
 * the buyer's confirmation the sale is completed.
 */

export const HANDOVER_NOTE_LIMITS = { chars: 500, lines: 8 } as const;
const MAX_ODOMETER_KM = 2_000_000;
const MAX_KEYS = 20;

/** Stored as it reads: invisible characters and spare blank lines go, as in the contract. */
const remarks = z
  .string()
  .max(HANDOVER_NOTE_LIMITS.chars * 4)
  .transform((value) => cleanText(value.replace(LONE_SURROGATE, '')))
  .refine(
    (value) => value.length <= HANDOVER_NOTE_LIMITS.chars,
    `Bitte höchstens ${HANDOVER_NOTE_LIMITS.chars} Zeichen.`,
  )
  .refine(
    (value) => value.split('\n').length <= HANDOVER_NOTE_LIMITS.lines,
    `Bitte höchstens ${HANDOVER_NOTE_LIMITS.lines} Zeilen.`,
  );

/** A whole number as typed, e.g. „84.500“, stored as digits only: „84500“. */
const wholeNumber = (min: number, max: number, message: string) =>
  z
    .string()
    .max(40)
    .transform((value) => parseWholeNumber(value.trim()))
    .refine((value) => value !== null && value >= min && value <= max, message)
    .transform(String);

/** Date („YYYY-MM-DD“) and time („HH:MM“) in Germany at that moment. */
export function germanMoment(at: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    time: `${part('hour')}:${part('minute')}`,
  };
}

/** What the seller enters at the handover. */
export const SellerHandoverSchema = z.object({
  date: z.string().max(20).refine(isDate, 'Bitte gib das Datum der Übergabe an.'),
  time: z
    .string()
    .max(10)
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Bitte gib die Uhrzeit an, zum Beispiel 14:30.'),
  odometerKm: wholeNumber(
    0,
    MAX_ODOMETER_KM,
    'Bitte gib den Tachostand bei der Übergabe in ganzen Kilometern an.',
  ),
  keys: wholeNumber(1, MAX_KEYS, 'Bitte gib die Zahl der übergebenen Schlüssel an.'),
  // Each document once, in the order of the contract; unknown ones are left out.
  documents: z
    .array(z.unknown())
    .max(CONTRACT_DOCUMENTS.length * 2)
    .transform((documents) =>
      CONTRACT_DOCUMENTS.filter((document) => documents.includes(document)),
    ),
  remarks,
  paid: z.literal(true, {
    error: 'Bestätige die Übergabe erst, wenn du den Kaufpreis vollständig erhalten hast.',
  }),
});
export type SellerHandoverInput = z.input<typeof SellerHandoverSchema>;
export type SellerHandover = z.infer<typeof SellerHandoverSchema>;

/** What the buyer sends to confirm: the seller's entries they saw, and a note of their own. */
export const BuyerHandoverSchema = z.object({
  /** When the seller last saved the entries the buyer confirms (`handover.seller.updatedAt`). */
  version: z.string().max(40),
  note: remarks,
  received: z.literal(true, {
    error: 'Bestätige erst, wenn du Auto, Schlüssel und Unterlagen erhalten hast.',
  }),
});
export type BuyerHandoverInput = z.input<typeof BuyerHandoverSchema>;

export interface BuyerHandover {
  note: string;
}

/** A side's entries as saved, with when they were saved. */
const saved = <T extends z.ZodType>(schema: T) =>
  z.object({ values: schema, updatedAt: z.string() }).nullable();

const StoredSellerHandoverSchema = z.object({
  date: z.string(),
  time: z.string(),
  odometerKm: z.string(),
  keys: z.string(),
  documents: z.array(z.enum(CONTRACT_DOCUMENTS)),
  remarks: z.string(),
  paid: z.literal(true),
});

export const PrivateSaleHandoverSchema = z.object({
  seller: saved(StoredSellerHandoverSchema),
  buyer: saved(z.object({ note: z.string() })),
});
export type PrivateSaleHandover = z.infer<typeof PrivateSaleHandoverSchema>;

/** The seller's entries as stored; null if there are none or they no longer read. */
export function restoreSellerHandover(value: unknown): SellerHandover | null {
  const parsed = SellerHandoverSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** The buyer's confirmation as stored; null if there is none. */
export function restoreBuyerHandover(value: unknown): BuyerHandover | null {
  if (typeof value !== 'object' || value === null) return null;
  const parsed = remarks.safeParse((value as { note?: unknown }).note ?? '');
  return { note: parsed.success ? parsed.data : '' };
}
