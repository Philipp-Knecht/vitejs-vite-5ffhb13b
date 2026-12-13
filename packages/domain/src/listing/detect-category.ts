import { KLEINANZEIGEN_CARS_CATEGORY_ID, type ListingCategory } from '@kaufcheck/shared';
import { parsePrice } from '../text/numbers';
import { foldGerman } from '../text/text';
import { unicodeGlobal, type DescriptionSignals } from '../vehicle/description-signals';
import { findMakeInText } from '../vehicle/vocabulary';
import { attributeKeyForLabel, type AttributeKey } from './attribute-keys';
import type { ParsedListing } from './parsed-listing';

export type VehicleKind = 'car' | 'motorcycle' | 'caravan' | 'commercial' | 'parts';

export interface CategoryDetection {
  category: ListingCategory | null;
  vehicleKind: VehicleKind | null;
  confidence: 'high' | 'medium' | 'low';
}

const CAR_DETAIL_KEYS: readonly AttributeKey[] = [
  'make',
  'model',
  'mileage',
  'firstRegistration',
  'fuel',
  'power',
  'transmission',
  'hu',
  'bodyType',
];

const MOTORCYCLE_WORDS =
  /\b(motorrad|motorroller|roller|moped|mofa|quad|chopper|enduro|supersportler|naked\s*bike)\b/i;

/** A bare odometer figure ("158tkm", "158.000 km"). */
const ODOMETER_FIGURE =
  /\b\d{1,3}(?:[.,]\d)?\s*(?:tkm|tsd\.?\s*km)\b|\b\d{1,3}(?:\.\d{3})+\s*km\b/i;

/** A model year in the title ("Porsche Cayman S 2006", "Golf 7 2016, TÜV neu"). */
const TITLE_YEAR = /(?:^|\s)(?:19[5-9]\d|20[0-4]\d)(?=[\s,;)]|$)/;

/**
 * Parts sellers name the part in the title ("Cayman S Motor 3.4", "Golf 7 Winterreifen").
 * Matched as word endings, so compounds such as "Austauschmotor" count too.
 */
const PART_WORDS =
  /(?:motor(?:en|block)?|getriebe|tür(?:en)?|felgen?|reifen|räder|radsatz|\bsitze?|sitzbank|scheinwerfer|leuchten?|stoßstangen?|haube|heckklappe|kotflügel|spiegel|steuergerät|turbolader|lenkrad|auspuff|katalysator|achsen?|tacho|kombiinstrument|radio|teile|zubehör|ausschlachten|schlachtfest|bremsen?|bremsscheiben?|beläge|kupplung|kühler|anlasser|lichtmaschine|zylinderkopf|dämpfer|fahrwerk|federn|lenker|wellen?|kabelbaum|front|hardtop|verdeck|interieur|innenraum|display|klimakompressor|pumpe|differential|düsen)\b/i;

/** "Schlachte meinen A4 aus", "Teile aus BMW E46 … einzeln abzugeben": a car sold off in parts. */
const PARTED_OUT =
  /schlachte\w*\b[^.!?\n]*\baus\b|schlachtfest|ausgeschlachtet|\b(?:ausgebaut|ausbau|demontiert)\b|(?<!\bnicht\s)\beinzeln\b|\bteile\s+(?:aus|vo[mn])\b|\baus\s+(?:einem|dem|meinem)?\s*(?:fahrzeug|auto|spender\w*)\b|spender(?:fahrzeug|auto)|\bpasst\s+(?:für|an)\b/i;

/** "Autoteile & Reifen", "Ersatz- & Reparaturteile": a marketplace category for parts. */
const PARTS_CATEGORY = /teile|reifen|zubehör/i;

/** A whole car rarely sells for less; most part ads do. */
const MIN_MISFILED_CAR_PRICE_EUR = 500;

export function namesPartsCategory(value: string): boolean {
  return PARTS_CATEGORY.test(value);
}

/** True when a listing title names a car part rather than a car. */
export function titleNamesPart(title: string | null): boolean {
  return title !== null && unicodeGlobal(PART_WORDS).test(title);
}

function kindFromHints(hints: readonly string[]): VehicleKind | null {
  const folded = hints.map((hint) => foldGerman(hint));
  if (folded.some((hint) => /^autos?$/.test(hint))) return 'car';
  if (folded.some((hint) => /motorraeder|motorroller/.test(hint))) return 'motorcycle';
  if (folded.some((hint) => /wohnwagen|wohnmobil/.test(hint))) return 'caravan';
  if (folded.some((hint) => /nutzfahrzeug|anhaenger/.test(hint))) return 'commercial';
  if (folded.some((hint) => /autoteile|reifen\s*&\s*felgen|ersatzteile/.test(hint))) return 'parts';
  return null;
}

/**
 * Sellers sometimes file a whole car under "Autoteile & Reifen" (e.g. one
 * with a defect). The title then names the car, not a part, the price is a
 * car's, the text gives its mileage and year, and it is not sold off in parts
 * ("Teile aus BMW E46", "ausgebaut", "aus einem Spenderfahrzeug", "passt für …").
 */
function misfiledCar(parsed: ParsedListing, signals: DescriptionSignals): boolean {
  const title = parsed.title ?? '';
  if (!findMakeInText(title) || titleNamesPart(title)) return false;
  const price = parsed.priceText ? parsePrice(parsed.priceText) : null;
  if (!price || price.amountEur < MIN_MISFILED_CAR_PRICE_EUR) return false;
  const text = `${title}\n${parsed.description ?? ''}`;
  if (PARTED_OUT.test(text)) return false;
  const mileage = signals.mileageMentions.length > 0 || ODOMETER_FIGURE.test(text);
  const year =
    TITLE_YEAR.test(title) ||
    signals.registrationMentions.length > 0 ||
    signals.buildYearMentions.length > 0;
  return mileage && year;
}

/**
 * Decides which analyzer applies. Only cars are supported today; other
 * vehicles (motorcycles, caravans, parts) are recognized so the user gets a
 * clear "not supported yet" message instead of a car checklist.
 */
export function detectCategory(
  parsed: ParsedListing,
  signals: DescriptionSignals,
  urlCategoryId: string | null,
): CategoryDetection {
  if (urlCategoryId === KLEINANZEIGEN_CARS_CATEGORY_ID) {
    return { category: 'vehicle', vehicleKind: 'car', confidence: 'high' };
  }

  const hintedKind = kindFromHints(parsed.categoryHints);
  if (hintedKind && !(hintedKind === 'parts' && misfiledCar(parsed, signals))) {
    return { category: 'vehicle', vehicleKind: hintedKind, confidence: 'high' };
  }

  const keys = new Set(
    parsed.attributes
      .map((attribute) => attributeKeyForLabel(attribute.label))
      .filter((key): key is AttributeKey => key !== null),
  );
  const carDetailCount = CAR_DETAIL_KEYS.filter((key) => keys.has(key)).length;
  const text = `${parsed.title ?? ''}\n${parsed.description ?? ''}`;
  const motorcycle = MOTORCYCLE_WORDS.test(text) || /\bccm\b/i.test(text);

  if (carDetailCount >= 3) {
    if (motorcycle && !keys.has('doors') && !keys.has('bodyType')) {
      return { category: 'vehicle', vehicleKind: 'motorcycle', confidence: 'medium' };
    }
    return {
      category: 'vehicle',
      vehicleKind: 'car',
      confidence: carDetailCount >= 5 ? 'high' : 'medium',
    };
  }

  const hasMake = Boolean(findMakeInText(text)) || keys.has('make');
  // A bare km figure plus a year in a title that names no part ("Porsche Cayman S 2006", "158tkm").
  const bareCar =
    ODOMETER_FIGURE.test(text) &&
    TITLE_YEAR.test(parsed.title ?? '') &&
    !titleNamesPart(parsed.title);
  const vehicleSignals =
    Number(signals.mileageMentions.length > 0 || keys.has('mileage') || bareCar) +
    Number(
      signals.registrationMentions.length > 0 ||
        signals.buildYearMentions.length > 0 ||
        keys.has('firstRegistration') ||
        bareCar,
    ) +
    Number(signals.huMention !== null || signals.huNew !== null || keys.has('hu')) +
    Number(signals.powerMentions.length > 0 || keys.has('power'));

  if (hasMake && vehicleSignals >= 1) {
    if (motorcycle) return { category: 'vehicle', vehicleKind: 'motorcycle', confidence: 'low' };
    return {
      category: 'vehicle',
      vehicleKind: 'car',
      confidence: vehicleSignals >= 2 ? 'medium' : 'low',
    };
  }

  return { category: null, vehicleKind: null, confidence: 'low' };
}
