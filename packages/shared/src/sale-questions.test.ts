import { describe, expect, it } from 'vitest';
import {
  contractQuestions,
  EMPTY_SALE_REPLIES,
  PrivateSaleAskedSchema,
  PrivateSaleRepliesSchema,
  restoreAsked,
  restoreReplies,
} from './schemas/private-sale-questions';
import { CONTRACT_STATEMENTS } from './sale-contract';
import { SALE_NOTE_LIMITS, SALE_QUESTION_TEXTS, SALE_QUESTIONS } from './sale-questions';

describe('questions in a shared private sale', () => {
  it('has a text, a short name and a hint for every question, none of them asked twice', () => {
    for (const question of SALE_QUESTIONS) {
      const { short, text, hint } = SALE_QUESTION_TEXTS[question];
      expect(short.length, question).toBeGreaterThan(0);
      expect(text, question).toMatch(/\?$/);
      expect(hint, question).toMatch(/\?$/);
    }
    const shorts = SALE_QUESTIONS.map((question) => SALE_QUESTION_TEXTS[question].short);
    expect(new Set(shorts).size).toBe(shorts.length);
    // What the contract asks is not asked again.
    expect(
      SALE_QUESTIONS.filter((key) => (CONTRACT_STATEMENTS as readonly string[]).includes(key)),
    ).toEqual([]);
  });

  it('takes each known question once, in the order of the list', () => {
    expect(
      PrivateSaleAskedSchema.parse({ asked: ['rust', 'service', 'rust', 'nope', 3, null] }),
    ).toEqual({ asked: ['service', 'rust'] });
    expect(PrivateSaleAskedSchema.parse({ asked: [] })).toEqual({ asked: [] });
    expect(PrivateSaleAskedSchema.safeParse({}).success).toBe(false);
    expect(PrivateSaleAskedSchema.safeParse({ asked: Array(100).fill('rust') }).success).toBe(
      false,
    );
  });

  it('stores notes as they read, and refuses what is too long', () => {
    const parsed = PrivateSaleRepliesSchema.parse({
      replies: { rust: { answer: 'yes', note: ' \u200bKleine Stelle\r\n\r\n\r\nam Radlauf ' } },
    });
    expect(parsed.replies.rust).toEqual({
      answer: 'yes',
      note: 'Kleine Stelle\n\nam Radlauf',
      inContract: false,
    });
    expect(parsed.replies).toEqual({ ...EMPTY_SALE_REPLIES, rust: parsed.replies.rust });

    const long = PrivateSaleRepliesSchema.safeParse({
      replies: { rust: { answer: 'no', note: 'x'.repeat(SALE_NOTE_LIMITS.chars + 1) } },
    });
    expect(long.success).toBe(false);
    // Spaces that go when stored do not count.
    const padded = PrivateSaleRepliesSchema.safeParse({
      replies: { rust: { answer: 'no', note: `  ${'x'.repeat(SALE_NOTE_LIMITS.chars)}  ` } },
    });
    expect(padded.success).toBe(true);
    for (const answer of ['maybe', 'Ja', null])
      expect(
        PrivateSaleRepliesSchema.safeParse({ replies: { rust: { answer, note: '' } } }).success,
        String(answer),
      ).toBe(false);
    // A question no longer on the list is left out, not refused.
    expect(
      PrivateSaleRepliesSchema.parse({ replies: { askAnything: { answer: 'yes', note: '' } } }),
    ).toEqual({ replies: EMPTY_SALE_REPLIES });
  });

  it('takes an answer into the contract only when the seller ticks it, answers, and may', () => {
    const { replies } = PrivateSaleRepliesSchema.parse({
      replies: {
        rust: { answer: 'yes', note: 'Radlauf', inContract: true },
        pets: { answer: '', note: 'Hund', inContract: true },
        smoking: { answer: 'no', note: '' },
        testDrive: { answer: 'yes', note: '', inContract: true },
      },
    });
    expect(replies.rust.inContract).toBe(true);
    expect(replies.pets.inContract).toBe(false);
    expect(replies.smoking.inContract).toBe(false);
    expect(replies.testDrive.inContract).toBe(false);
    expect(
      PrivateSaleRepliesSchema.safeParse({
        replies: { rust: { answer: 'yes', note: '', inContract: 'ja' } },
      }).success,
    ).toBe(false);
    expect(SALE_QUESTIONS.filter((question) => !SALE_QUESTION_TEXTS[question].contract)).toEqual([
      'testDrive',
      'inspection',
    ]);
  });

  it('gives the contract the ticked answers to questions still asked, in the order of the list', () => {
    const replies = {
      ...EMPTY_SALE_REPLIES,
      rust: { answer: 'yes' as const, note: 'Radlauf', inContract: true },
      service: { answer: 'no' as const, note: '', inContract: true },
      smoking: { answer: 'no' as const, note: '', inContract: false },
      pets: { answer: 'unknown' as const, note: '', inContract: true },
    };
    const at = new Date(2026, 11, 24, 23, 30).toISOString();
    expect(
      contractQuestions({
        asked: { values: ['service', 'rust', 'smoking'], updatedAt: at },
        replies: { values: replies, updatedAt: at },
      }),
    ).toEqual({
      at: '2026-12-24',
      items: [
        { text: SALE_QUESTION_TEXTS.service.text, answer: 'no', note: '' },
        { text: SALE_QUESTION_TEXTS.rust.text, answer: 'yes', note: 'Radlauf' },
      ],
    });
    // Nothing ticked, nothing answered or nothing asked: no block in the contract.
    expect(
      contractQuestions({
        asked: { values: ['smoking'], updatedAt: at },
        replies: { values: replies, updatedAt: at },
      }),
    ).toBeNull();
    expect(
      contractQuestions({ asked: null, replies: { values: replies, updatedAt: at } }),
    ).toBeNull();
    expect(
      contractQuestions({ asked: { values: ['rust'], updatedAt: at }, replies: null }),
    ).toBeNull();
  });

  it('reads what was stored, question by question', () => {
    expect(restoreAsked(null)).toBeNull();
    expect(restoreAsked({})).toBeNull();
    expect(restoreAsked(['pets', 'gone', 'smoking'])).toEqual(['smoking', 'pets']);
    expect(restoreReplies(null)).toBeNull();
    expect(restoreReplies([])).toBeNull();
    expect(
      restoreReplies({ pets: { answer: 'no', note: 'Nie' }, rust: { answer: 'maybe' }, gone: 1 }),
    ).toEqual({ ...EMPTY_SALE_REPLIES, pets: { answer: 'no', note: 'Nie', inContract: false } });
    // Taken into the contract only where that is allowed.
    expect(
      restoreReplies({
        pets: { answer: 'no', note: '', inContract: true },
        testDrive: { answer: 'yes', note: '', inContract: true },
      }),
    ).toMatchObject({
      pets: { inContract: true },
      testDrive: { inContract: false },
    });
  });
});
