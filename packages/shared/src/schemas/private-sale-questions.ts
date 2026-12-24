import { z } from 'zod';
import { cleanText } from '../sale-contract';
import {
  EMPTY_SALE_REPLY,
  SALE_NOTE_LIMITS,
  SALE_QUESTIONS,
  SALE_REPLY_ANSWERS,
  type SaleQuestion,
  type SaleReply,
} from '../sale-questions';
import { LONE_SURROGATE } from './private-sale-contract';

/**
 * The questions of a shared private sale: the buyer saves which ones to ask, the seller
 * saves the answers. Each side only its own.
 */

/** Each known question once, in the order of the list; unknown ones are left out. */
const inOrder = (asked: readonly unknown[]): SaleQuestion[] =>
  SALE_QUESTIONS.filter((question) => asked.includes(question));

export const PrivateSaleAskedSchema = z.object({
  asked: z
    .array(z.unknown())
    .max(SALE_QUESTIONS.length * 2)
    .transform(inOrder),
});
export type PrivateSaleAsked = z.infer<typeof PrivateSaleAskedSchema>;

/** Stored as it reads: invisible characters and spare blank lines go, as in the contract. */
const note = z
  .string()
  .max(SALE_NOTE_LIMITS.chars * 4)
  .transform((value) => cleanText(value.replace(LONE_SURROGATE, '')))
  .refine(
    (value) => value.length <= SALE_NOTE_LIMITS.chars,
    `Bitte höchstens ${SALE_NOTE_LIMITS.chars} Zeichen.`,
  )
  .refine(
    (value) => value.split('\n').length <= SALE_NOTE_LIMITS.lines,
    `Bitte höchstens ${SALE_NOTE_LIMITS.lines} Zeilen.`,
  );

const SaleReplySchema = z.object({
  answer: z.enum(SALE_REPLY_ANSWERS).or(z.literal('')),
  note,
});

const repliesShape = Object.fromEntries(
  SALE_QUESTIONS.map((question) => [question, SaleReplySchema.default({ ...EMPTY_SALE_REPLY })]),
) as Record<SaleQuestion, z.ZodDefault<typeof SaleReplySchema>>;

export const PrivateSaleRepliesSchema = z.object({ replies: z.object(repliesShape) });
export type PrivateSaleReplies = z.infer<typeof PrivateSaleRepliesSchema>;
export type SaleReplies = Record<SaleQuestion, SaleReply>;

export const EMPTY_SALE_REPLIES: SaleReplies = Object.fromEntries(
  SALE_QUESTIONS.map((question) => [question, EMPTY_SALE_REPLY]),
) as SaleReplies;

/** A side's input as saved, with when it was last saved. */
const saved = <T extends z.ZodType>(schema: T) =>
  z.object({ values: schema, updatedAt: z.string() }).nullable();

export const PrivateSaleQuestionsSchema = z.object({
  asked: saved(z.array(z.enum(SALE_QUESTIONS))),
  replies: saved(z.record(z.enum(SALE_QUESTIONS), SaleReplySchema)),
});
export type PrivateSaleQuestions = z.infer<typeof PrivateSaleQuestionsSchema>;

/** The questions as stored; one no longer in the list is left out. */
export function restoreAsked(value: unknown): SaleQuestion[] | null {
  return Array.isArray(value) ? inOrder(value) : null;
}

/** The answers as stored, question by question: what does not fit (any more) is empty. */
export function restoreReplies(value: unknown): SaleReplies | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  return Object.fromEntries(
    SALE_QUESTIONS.map((question) => {
      const parsed = SaleReplySchema.safeParse(source[question]);
      return [question, parsed.success ? parsed.data : EMPTY_SALE_REPLY];
    }),
  ) as SaleReplies;
}
