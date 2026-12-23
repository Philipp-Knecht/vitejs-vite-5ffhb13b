import type { SaleSide } from '@kaufcheck/shared';
import { isStringArray, readJson, writeJson } from '../../lib/storage';
import { SITE_URL } from '../../pages/legal/site-info';

export const PRIVATE_SALE_PATH = '/kauf';
export const privateSalePath = (id: string) => `${PRIVATE_SALE_PATH}/${id}`;

/** How real links to a sale begin; every sale page says so (against copied handover pages). */
export const REAL_LINK_START = `${SITE_URL}/kauf/`;

export const SIDE_LABEL: Record<SaleSide, string> = { seller: 'Verkäufer', buyer: 'Käufer' };
export const YOU_DO: Record<SaleSide, string> = { seller: 'Du verkaufst', buyer: 'Du kaufst' };

/**
 * Sales this browser joined by invitation. Only their ids, so that the other
 * side finds them again without an account; access itself is the cookie the
 * server set, which this list cannot replace.
 */
const GUEST_SALES_KEY = 'kaufcheck:privatkauf-beigetreten';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isSaleId = (value: string) => UUID.test(value);

export function readGuestSales(): string[] {
  return readJson(GUEST_SALES_KEY, [], isStringArray).filter(isSaleId);
}

export function rememberGuestSale(id: string): void {
  const ids = readGuestSales().filter((item) => item !== id);
  writeJson(GUEST_SALES_KEY, [id, ...ids].slice(0, 20));
}

export function forgetGuestSale(id: string): void {
  const ids = readGuestSales();
  if (ids.includes(id))
    writeJson(
      GUEST_SALES_KEY,
      ids.filter((item) => item !== id),
    );
}
