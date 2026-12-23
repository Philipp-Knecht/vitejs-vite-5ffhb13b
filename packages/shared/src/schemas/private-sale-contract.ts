import { z } from 'zod';
import { FUEL_TYPES } from '../labels';
import {
  CONTRACT_DOCUMENTS,
  CONTRACT_STATEMENTS,
  EMPTY_SALE_CONTRACT,
  validateSaleContract,
  type ContractParty,
  type ContractStatement,
  type SaleContractValues,
} from '../sale-contract';

/**
 * The purchase contract of a shared private sale: each side fills in its own part.
 * The seller describes the car and sets the terms; the buyer gives their details.
 * The ID numbers are never stored: they are typed in for the PDF only.
 */

/** Raw lengths: the contract's own limits are checked by validateSaleContract. */
const line = z.string().max(400);
const short = z.string().max(40);
const text = z.string().max(6000);

const byStatement = <T extends z.ZodType>(schema: T) =>
  z.object(
    Object.fromEntries(CONTRACT_STATEMENTS.map((key) => [key, schema])) as Record<
      ContractStatement,
      T
    >,
  );

export type PrivateSaleParty = Omit<ContractParty, 'idNumber'>;

const PartySchema = z.object({
  name: line,
  street: line,
  city: line,
  birthDate: short,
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
  documents: z
    .array(z.enum(CONTRACT_DOCUMENTS))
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

const partyOf = ({ idNumber: _idNumber, ...party }: ContractParty): PrivateSaleParty => party;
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
 * becomes a line to fill in by hand. ID numbers come only from the PDF form.
 */
export function privateSaleContract(
  seller: PrivateSaleSellerPart | null,
  buyer: PrivateSaleBuyerPart | null,
  idNumbers: { seller: string; buyer: string } = { seller: '', buyer: '' },
): SaleContractValues {
  const { party: sellerParty, ...terms } = seller ?? EMPTY_SELLER_PART;
  const buyerParty = (buyer ?? EMPTY_BUYER_PART).party;
  return {
    ...terms,
    seller: { ...sellerParty, idNumber: idNumbers.seller },
    buyer: { ...buyerParty, idNumber: idNumbers.buyer },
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
