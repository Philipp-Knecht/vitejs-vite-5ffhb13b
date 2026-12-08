import { describe, expect, it } from 'vitest';
import { ChatCardSchema } from './chat';

describe('the card of a vehicle registration', () => {
  const card = (vin: string | null) => ({
    type: 'registration',
    title: 'VOLKSWAGEN Golf',
    facts: [{ label: 'Erstzulassung (B)', value: '01.03.2016' }],
    vin,
  });

  it('carries only a plausible FIN in upper case, which goes into a partner link', () => {
    expect(ChatCardSchema.safeParse(card('WVWZZZ1KZAW123456')).success).toBe(true);
    expect(ChatCardSchema.safeParse(card(null)).success).toBe(true);
    expect(ChatCardSchema.safeParse(card('wvwzzz1kzaw123456')).success).toBe(false);
    expect(ChatCardSchema.safeParse(card('WVWZZZ1KZAW12345O')).success).toBe(false);
    expect(ChatCardSchema.safeParse(card('x&y=1')).success).toBe(false);
  });
});
