import { describe, expect, it } from 'vitest';
import { modelDemandOf } from './model-demand-service';

describe('modelDemandOf', () => {
  const chat = { freeText: true };
  const listing = { freeText: false };

  it('names a catalog model without knowledge by its catalog id', () => {
    expect(modelDemandOf('VW', 'arteon', chat)).toEqual({
      key: 'vw|vw-arteon',
      makeId: 'vw',
      modelId: 'vw-arteon',
      model: 'Arteon',
    });
    // A listing's longer name finds it too.
    expect(modelDemandOf('Dacia', 'Jogger Extreme 1.0 TCe', listing)?.key).toBe(
      'dacia|dacia-jogger',
    );
  });

  it('leaves out models with knowledge and makes it does not know', () => {
    expect(modelDemandOf('VW', 'Golf', chat)).toBeNull();
    expect(modelDemandOf('Volkswagen', 'Golf Variant', chat)).toBeNull();
    expect(modelDemandOf('Trabbi', 'P 601', chat)).toBeNull();
    expect(modelDemandOf('VW', '', chat)).toBeNull();
    expect(modelDemandOf(null, 'Arteon', chat)).toBeNull();
  });

  it('keeps a model the catalog does not know only from the chat, as a short name', () => {
    expect(modelDemandOf('Dacia', '  Bigster ', chat)).toEqual({
      key: 'dacia|~bigster',
      makeId: 'dacia',
      modelId: null,
      model: 'Bigster',
    });
    expect(modelDemandOf('Dacia', 'Bigster', listing)).toBeNull();
    expect(modelDemandOf('Tesla', 'Model 3', chat)?.model).toBe('Model 3');
    // Two short digit groups are still a model name, not a number.
    expect(modelDemandOf('Dacia', 'Bigster 140 4WD', chat)?.model).toBe('Bigster 140 4WD');
  });

  it('never keeps text that is no model name', () => {
    for (const text of [
      'mein Nachbar Max Mustermann',
      'max@example.de',
      'Tel 0171 2345678',
      'WVWZZZ1KZAW123456',
      '12345',
      '<script>',
      'Dacia',
      // Number plates, digit groups (phone number, split FIN), kinds of car instead of a model.
      'B AB 1234',
      'M-XY 123E',
      '0171 2345 678',
      'WVWZZZ1K ZAW12 3456',
      'SUV',
      'Elektro',
      'Kombi',
    ])
      expect(modelDemandOf('Dacia', text, chat), text).toBeNull();
  });
});
