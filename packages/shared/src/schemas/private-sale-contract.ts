import { z } from 'zod';
import { FUEL_TYPES } from '../labels';
import {
  CONTRACT_DOCUMENTS,
  CONTRACT_STATEMENTS,
  EMPTY_SALE_CONTRACT,
  INVISIBLE,
  validateSaleContract,
  type ContractParty,
  type ContractStatement,
  type SaleContractValues,
} from '../sale-contract';

/**
 * The purchase contract of a shared private sale: each side fills in its own part.
 * The seller describes the car and sets the terms; the buyer gives their details.
 * ID numbers and birth dates are never stored: they are typed in for the PDF only.
 */

/** A surrogate without its pair: not a character, and the database refuses it. */
export const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/**
 * Raw lengths (the contract's own limits are checked by validateSaleContract). What only
 * makes sense on screen goes, as in the PDF: control characters, marks that change the
 * writing direction; line breaks and spaces stay as typed.
 */
const stored = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.replace(INVISIBLE, '').replace(LONE_SURROGATE, ''));
const line = stored(400);
const short = stored(40);
const text = stored(6000);

const byStatement = <T extends z.ZodType>(schema: T) =>
  z.object(
    Object.fromEntries(CONTRACT_STATEMENTS.map((key) => [key, schema])) as Record<
      ContractStatement,
      T
    >,
  );

/** Only on paper: typed in for the PDF, never stored. */
export type PaperOnly = Pick<ContractParty, 'idNumber' | 'birthDate'>;
export type PrivateSaleParty = Omit<ContractParty, keyof PaperOnly>;
const NO_PAPER_ONLY: PaperOnly = { idNumber: '', birthDate: '' };

const PartySchema = z.object({
  name: line,
  street: line,
  city: line,
  phone: line,
  email: line,
  representative: line,
});

export const PrivateSaleBuyerPartSchema = z.object({ party: PartySchema });
export type PrivateSaleBuyerPart = z.infer<typeof PrivateSaleBuyerPartSchema>;

export const PrivateSaleSellerPartSchema = z.object({
  party: PartySchema,
  make: line,
  model: line,
  vin: short,
  plate: line,
  firstRegistration: line,
  registrationPart2Number: line,
  powerKw: short,
  powerPs: short,
  fuel: z.enum(FUEL_TYPES).or(z.literal('')),
  color: line,
  huUntil: short,
  keepers: short,
  registeredKeeper: line,
  odometerKm: short,
  totalMileage: z.enum(['', 'matches', 'unknown', 'differs', 'agreed']),
  totalMileageKm: short,
  battery: z.enum(['', 'included', 'rented']),
  answers: byStatement(z.enum(['', 'yes', 'no', 'unknown'])),
  details: byStatement(text),
  knownDefects: text,
  price: short,
  payment: z.enum(['', 'cash', 'transfer']),
  deposit: short,
  handoverDate: short,
  handoverTime: short,
  handoverPlace: line,
  registration: z.enum(['', 'deregistered', 'registered']),
  reRegisterBy: short,
  // Each document once, in the order of the contract.
  // Unknown ones are left out, e.g. one no longer in the contract.
  documents: z
    .array(z.unknown())
    .max(CONTRACT_DOCUMENTS.length * 2)
    .transform((documents) =>
      CONTRACT_DOCUMENTS.filter((document) => documents.includes(document)),
    ),
  keys: short,
  accessories: text,
  notIncluded: text,
  otherAgreements: text,
});
export type PrivateSaleSellerPart = z.infer<typeof PrivateSaleSellerPartSchema>;

export type PrivateSalePart = PrivateSaleSellerPart | PrivateSaleBuyerPart;

const partyOf = ({
  idNumber: _idNumber,
  birthDate: _birthDate,
  ...party
}: ContractParty): PrivateSaleParty => party;
const { seller: _seller, buyer: _buyer, ...emptyTerms } = EMPTY_SALE_CONTRACT;

export const EMPTY_SELLER_PART: PrivateSaleSellerPart = {
  ...emptyTerms,
  party: partyOf(EMPTY_SALE_CONTRACT.seller),
};
export const EMPTY_BUYER_PART: PrivateSaleBuyerPart = {
  party: partyOf(EMPTY_SALE_CONTRACT.buyer),
};

/** A side's part as saved, with when it was last saved. */
const savedPart = <T extends z.ZodType>(schema: T) =>
  z.object({ values: schema, updatedAt: z.string() }).nullable();

export const PrivateSalePartsSchema = z.object({
  seller: savedPart(PrivateSaleSellerPartSchema),
  buyer: savedPart(PrivateSaleBuyerPartSchema),
});
export type PrivateSaleParts = z.infer<typeof PrivateSalePartsSchema>;

/**
 * The whole contract from both parts; what a side has not filled in stays empty and
 * becomes a line to fill in by hand. ID numbers and birth dates come only from the PDF form.
 */
export function privateSaleContract(
  seller: PrivateSaleSellerPart | null,
  buyer: PrivateSaleBuyerPart | null,
  paper: { seller: PaperOnly; buyer: PaperOnly } = { seller: NO_PAPER_ONLY, buyer: NO_PAPER_ONLY },
): SaleContractValues {
  const { party: sellerParty, ...terms } = seller ?? EMPTY_SELLER_PART;
  const buyerParty = (buyer ?? EMPTY_BUYER_PART).party;
  return {
    ...terms,
    seller: { ...sellerParty, ...paper.seller },
    buyer: { ...buyerParty, ...paper.buyer },
  };
}

/**
 * The contract's checks for one side's part, keyed by the part's fields
 * (`party.name`, `price`, `details.damageOwn` …).
 */
export function privateSalePartErrors(
  side: 'seller' | 'buyer',
  part: PrivateSalePart,
  now: Date = new Date(),
): Record<string, string> {
  const values =
    side === 'seller'
      ? privateSaleContract(part as PrivateSaleSellerPart, null)
      : privateSaleContract(null, part);
  const errors: Record<string, string> = {};
  for (const [field, message] of Object.entries(validateSaleContract(values, now))) {
    if (!message) continue;
    if (field.startsWith(`${side}.`)) errors[`party.${field.slice(side.length + 1)}`] = message;
    else if (side === 'seller' && !field.startsWith('buyer.')) errors[field] = message;
  }
  return errors;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Reads a part as stored, field by field: what no longer fits the contract (a field that
 * came later, a choice that was dropped) is empty, the rest stays. So a part saved before
 * the contract changed is still shown, and saved again as a whole.
 */
function restore<T extends Record<string, unknown>>(
  schema: z.ZodObject,
  empty: T,
  value: unknown,
): T {
  const source = isRecord(value) ? value : {};
  const result: Record<string, unknown> = { ...empty };
  const shape = schema.shape as Record<string, z.ZodType | undefined>;
  for (const [key, fallback] of Object.entries(empty)) {
    const field = shape[key];
    if (!field) continue;
    if (isRecord(fallback) && field instanceof z.ZodObject)
      result[key] = restore(field, fallback, source[key]);
    else {
      const parsed = field.safeParse(source[key]);
      if (parsed.success) result[key] = parsed.data;
    }
  }
  return result as T;
}

export function restoreSellerPart(value: unknown): PrivateSaleSellerPart | null {
  return isRecord(value) ? restore(PrivateSaleSellerPartSchema, EMPTY_SELLER_PART, value) : null;
}

export function restoreBuyerPart(value: unknown): PrivateSaleBuyerPart | null {
  return isRecord(value) ? restore(PrivateSaleBuyerPartSchema, EMPTY_BUYER_PART, value) : null;
}
