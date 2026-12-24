import { z } from 'zod';
import type { SaleSide } from './private-sale';

/**
 * What each side does after the handover, ticked off in the sale; both see the other's ticks.
 * The texts and their sources are in the app, the guides say more.
 */
export const SELLER_STEPS = ['notice', 'insurance', 'tax', 'app'] as const;
export const BUYER_STEPS = ['insurance', 'registration', 'myCar'] as const;
export type SellerStep = (typeof SELLER_STEPS)[number];
export type BuyerStep = (typeof BUYER_STEPS)[number];

export const stepsOf = (side: SaleSide): readonly string[] =>
  side === 'seller' ? SELLER_STEPS : BUYER_STEPS;

/** One tick or untick in the caller's own list. */
export const saleChecklistToggleSchema = (side: SaleSide) =>
  z.object({
    step: z.enum(stepsOf(side) as [string, ...string[]], {
      error: 'Diesen Schritt gibt es nicht.',
    }),
    done: z.boolean({ error: 'Gib an, ob der Schritt erledigt ist.' }),
  });
export interface SaleChecklistToggle {
  step: string;
  done: boolean;
}

/** Each side's ticked steps with when they were ticked, and when the side last changed them. */
const saved = <T extends z.ZodType>(schema: T) =>
  z.object({ values: schema, updatedAt: z.string() }).nullable();

export const PrivateSaleChecklistSchema = z.object({
  seller: saved(z.record(z.string(), z.string())),
  buyer: saved(z.record(z.string(), z.string())),
});
export type PrivateSaleChecklist = z.infer<typeof PrivateSaleChecklistSchema>;

/** A side's ticks as stored: only its own steps, each with a valid time. */
export function restoreChecklist(side: SaleSide, value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const stored = value as Record<string, unknown>;
  return Object.fromEntries(
    stepsOf(side).flatMap((step) => {
      const at = stored[step];
      return typeof at === 'string' && !Number.isNaN(Date.parse(at)) ? [[step, at]] : [];
    }),
  );
}
