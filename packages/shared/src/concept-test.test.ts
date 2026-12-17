import { describe, expect, it } from 'vitest';
import { conceptChannel, conceptPassed, isConceptPage } from './concept-test';

describe('concept test pages', () => {
  it('reads the channel from the link and falls back to direkt', () => {
    expect(conceptChannel('?k=forum')).toBe('forum');
    expect(conceptChannel('?k=Anzeige')).toBe('anzeige');
    expect(conceptChannel('?utm=x&k=social')).toBe('social');
    expect(conceptChannel('')).toBe('direkt');
    expect(conceptChannel('?k=newsletter')).toBe('direkt');
    expect(conceptChannel('?k=')).toBe('direkt');
  });

  it('passes only with enough visits and enough clicks', () => {
    expect(conceptPassed(300, 30)).toBe(true);
    expect(conceptPassed(299, 299)).toBe(false);
    expect(conceptPassed(1000, 99)).toBe(false);
    expect(conceptPassed(0, 0)).toBe(false);
  });

  it('knows its pages', () => {
    expect(isConceptPage('/e-auto-akku')).toBe(true);
    expect(isConceptPage('/privat-kaufen-verkaufen')).toBe(true);
    expect(isConceptPage('/auto-verkaufen')).toBe(false);
  });
});
