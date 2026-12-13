import { findListingModel, findMake, foldName } from '@kaufcheck/catalog';
import { ALL_KNOWLEDGE } from '@kaufcheck/catalog/knowledge-eager';
import { germanDay, type ModelDemandDto } from '@kaufcheck/shared';
import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../infrastructure/db/client';
import { isUniqueViolation } from '../infrastructure/db/client';
import { AppError } from '../lib/errors';

/** Where a model was asked for. */
export type ModelDemandSource = 'asked' | 'searched' | 'analysed';

/**
 * Rows for models outside the catalog at most: further ones are not added, those listed still
 * count. Catalog models always fit (the catalog bounds them), so free text cannot crowd them out.
 */
export const MODEL_DEMAND_MAX_FREE_TEXT_ROWS = 200;

/** Words that name a kind of car, not a model ("BMW SUV", "VW Elektro"). */
const NOT_A_MODEL = new Set(
  [
    'suv',
    'kombi',
    'limousine',
    'cabrio',
    'cabriolet',
    'coupe',
    'van',
    'bus',
    'kleinwagen',
    'kompaktwagen',
    'sportwagen',
    'gelaendewagen',
    'transporter',
    'pickup',
    'pick up',
    'elektro',
    'elektroauto',
    'e auto',
    'diesel',
    'benzin',
    'hybrid',
    'plug in hybrid',
    'automatik',
    'gebraucht',
    'gebrauchtwagen',
    'neuwagen',
    'auto',
    'modell',
    'modelle',
    'alle',
    'egal',
    'beliebig',
    'andere',
  ].map((word) => foldName(word)),
);

/** A German number plate ("B AB 1234", "M-XY 123E"). */
const NUMBER_PLATE = /^\p{L}{1,3}[\s-]\p{L}{1,2}[\s-]?\d{1,4}[eh]?$/iu;

const KNOWN = new Set(ALL_KNOWLEDGE.map((model) => model.id));

export interface ModelDemandEntry {
  key: string;
  makeId: string;
  modelId: string | null;
  model: string;
}

/**
 * The model a request names, when KaufCheck has no researched knowledge of it: null for an
 * unknown make, a model with knowledge, or text that does not look like a model name. Text
 * the catalog does not know is kept only when `freeText` is allowed (the chat, where the
 * model names it; a listing's text can hold anything).
 */
export function modelDemandOf(
  makeText: string | null | undefined,
  modelText: string | null | undefined,
  options: { freeText: boolean },
): ModelDemandEntry | null {
  const make = findMake(makeText);
  if (!make || !modelText) return null;
  const entry = findListingModel(make, modelText);
  if (entry) {
    if (KNOWN.has(entry.id)) return null;
    return {
      key: `${make.id}|${entry.id}`,
      makeId: make.id,
      modelId: entry.id,
      model: entry.model,
    };
  }
  if (!options.freeText) return null;
  const model = cleanModelText(modelText);
  if (!model) return null;
  const folded = foldName(model);
  if (!folded || folded === foldName(make.name) || NOT_A_MODEL.has(folded)) return null;
  return { key: `${make.id}|~${folded}`, makeId: make.id, modelId: null, model };
}

/**
 * A model name as typed, in a few short words ("Jogger", "Model 3", "ë-C4"); null for
 * anything else, such as a sentence, an e-mail address, a number plate or digits that could
 * be a phone number, postcode or FIN. Names of people cannot be told apart from model names;
 * the privacy policy says the name is kept as it was mentioned.
 */
function cleanModelText(text: string): string | null {
  const words = text.normalize('NFC').trim().split(/\s+/);
  if (words.length > 3) return null;
  const model = words.join(' ');
  if (model.length > 30 || !/^[\p{L}\p{N}][\p{L}\p{N} .+\-/!]*$/u.test(model)) return null;
  if (words.some((word) => word.length > 12) || NUMBER_PLATE.test(model)) return null;
  const digitGroups = model.match(/\d+/g) ?? [];
  if (digitGroups.join('').length > 4 || digitGroups.length > 2) return null;
  return model;
}

/**
 * Counts requests for models without researched knowledge, for the operator's list of what to
 * research next. Stores make, model, three counters and the first and last day – nothing about
 * who asked. Recording never fails the request it belongs to.
 */
export class ModelDemandService {
  constructor(
    private readonly db: Db,
    private readonly now: () => Date,
    private readonly logger: FastifyBaseLogger,
  ) {}

  record(
    makeText: string | null | undefined,
    modelText: string | null | undefined,
    source: ModelDemandSource,
  ): void {
    const entry = modelDemandOf(makeText, modelText, { freeText: source !== 'analysed' });
    if (!entry) return;
    this.count(entry, source).catch((error: unknown) =>
      this.logger.warn({ op: 'modelDemand.record', err: error }, 'model demand not counted'),
    );
  }

  /** Counts it; resolves once stored (for tests). */
  async count(entry: ModelDemandEntry, source: ModelDemandSource): Promise<void> {
    const day = germanDay(this.now());
    const update = { [source]: { increment: 1 }, lastDay: day };
    const updated = await this.db.modelDemand.updateMany({
      where: { key: entry.key },
      data: update,
    });
    if (updated.count > 0) return;
    if (
      entry.modelId === null &&
      (await this.db.modelDemand.count({ where: { modelId: null } })) >=
        MODEL_DEMAND_MAX_FREE_TEXT_ROWS
    )
      return;
    try {
      await this.db.modelDemand.create({
        data: { ...entry, [source]: 1, firstDay: day, lastDay: day },
      });
    } catch (error) {
      // Asked for twice at once: the other request added it.
      if (!isUniqueViolation(error)) throw error;
      await this.db.modelDemand.updateMany({ where: { key: entry.key }, data: update });
    }
  }

  /** Most requested first; a model that has knowledge by now says so. */
  async list(): Promise<ModelDemandDto[]> {
    const rows = await this.db.modelDemand.findMany();
    return rows
      .map((row) => {
        const make = findMake(row.makeId);
        const entry = row.modelId ? { id: row.modelId } : findListingModel(make, row.model);
        return {
          key: row.key,
          make: make?.name ?? row.makeId,
          model: row.model,
          asked: row.asked,
          searched: row.searched,
          analysed: row.analysed,
          total: row.asked + row.searched + row.analysed,
          firstDay: row.firstDay,
          lastDay: row.lastDay,
          knowledge: entry ? KNOWN.has(entry.id) : false,
          freeText: row.modelId === null,
        };
      })
      .sort(
        (a, b) =>
          b.total - a.total || b.lastDay.localeCompare(a.lastDay) || a.key.localeCompare(b.key),
      );
  }

  /**
   * Deletes the models that have knowledge by now and those outside the catalog that were
   * named only once – mostly typos and noise. Returns how many.
   */
  async prune(): Promise<number> {
    const researched = (await this.list()).filter((item) => item.knowledge).map((item) => item.key);
    const removed = await this.db.modelDemand.deleteMany({
      where: {
        OR: [
          { key: { in: researched } },
          // Free text comes only from the chat, so `analysed` stays 0 there.
          {
            modelId: null,
            OR: [
              { asked: 1, searched: 0 },
              { asked: 0, searched: 1 },
            ],
          },
        ],
      },
    });
    return removed.count;
  }

  async remove(key: string): Promise<void> {
    const removed = await this.db.modelDemand.deleteMany({ where: { key } });
    if (removed.count === 0) throw new AppError('NOT_FOUND');
  }
}
