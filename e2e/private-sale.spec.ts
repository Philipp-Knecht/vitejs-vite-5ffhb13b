import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalScroll, uniqueEmail } from './helpers';

const SALE_URL = /\/kauf\/[0-9a-f-]{36}$/;

async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
}

/** Registers from the sign-up link on /kauf and returns there. */
async function registerFromStart(page: Page): Promise<void> {
  await page.goto('/kauf');
  await page.getByRole('link', { name: 'Kostenloses Konto erstellen' }).click();
  await page.getByLabel('E-Mail-Adresse').fill(uniqueEmail());
  await page.getByLabel('Passwort').fill('ein-sicheres-passwort');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).toHaveURL(/\/kauf$/);
}

async function startSale(page: Page, label: string): Promise<string> {
  await page.getByLabel('Ich verkaufe ein Auto').check();
  await page.getByLabel('Um welches Auto geht es?').fill(label);
  await page.getByRole('button', { name: 'Kauf anlegen und Link erhalten' }).click();
  await expect(page).toHaveURL(SALE_URL);
  return page.getByLabel('Einladungslink').inputValue();
}

test('a seller starts a sale and the buyer joins by link, without an account', async ({
  page,
  browser,
}) => {
  await page.goto('/kauf');
  await expect(page.getByRole('heading', { level: 1, name: 'Privatkauf-Begleiter' })).toBeVisible();
  await registerFromStart(page);

  // The side has to be chosen.
  await page.getByLabel('Um welches Auto geht es?').fill('VW Golf 7, silber');
  await page.getByRole('button', { name: 'Kauf anlegen und Link erhalten' }).click();
  await expect(page.getByText('Bitte wähle, ob du verkaufst oder kaufst.')).toBeVisible();
  await expect(page.getByLabel('Ich verkaufe ein Auto')).toBeFocused();
  // Only the car: no links or numbers that the other side would read on this site.
  await page.getByLabel('Ich verkaufe ein Auto').check();
  await page.getByLabel('Um welches Auto geht es?').fill('Golf, Tel. 0151 23456789');
  await page.getByRole('button', { name: 'Kauf anlegen und Link erhalten' }).click();
  await expect(
    page.getByText('Bitte nenn nur das Auto, ohne Links, E-Mail-Adressen oder Telefonnummern.'),
  ).toBeVisible();
  const link = await startSale(page, 'VW Golf 7, silber');
  await expect(page.getByRole('heading', { level: 1, name: 'VW Golf 7, silber' })).toBeVisible();
  await expect(
    page.getByText('Du verkaufst (Verkäufer). Der Käufer ist noch nicht dabei.'),
  ).toBeVisible();
  expect(link).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/kauf\/einladung#[A-Za-z0-9_-]{43}$/);
  await expect(page.getByText(/Echte Links zu einem Kauf beginnen immer mit/)).toBeVisible();
  await expect(page.getByText(/löschen wir diesen Kauf mit allem/)).toBeVisible();
  await expectAccessible(page);

  // The link is shown once: not again after a reload.
  await page.reload();
  await expect(page.getByLabel('Einladungslink')).toHaveCount(0);
  await expect(page.getByText(/Ein Link ist offen bis/)).toBeVisible();

  // The buyer opens the link in another browser.
  const buyerContext = await browser.newContext();
  const buyer = await buyerContext.newPage();
  await buyer.goto(link);
  await expect(buyer.getByText('Du bist als Käufer eingeladen')).toBeVisible();
  await expect(buyer.getByText('So nennt die andere Seite das Auto:')).toBeVisible();
  await expect(buyer.getByRole('heading', { name: '„VW Golf 7, silber“' })).toBeVisible();
  await expectAccessible(buyer);
  await buyer.getByRole('button', { name: 'Einladung annehmen' }).click();
  await expect(buyer).toHaveURL(SALE_URL);
  await expect(buyer.getByText('Du kaufst (Käufer). Der Verkäufer ist dabei.')).toBeVisible();
  await expect(buyer.getByRole('button', { name: 'Kauf löschen' })).toHaveCount(0);
  const saleUrl = buyer.url();

  // The link is used up.
  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await other.goto(link);
  await expect(other.getByText('Diese Einladung gilt nicht')).toBeVisible();
  // Without the buyer's cookie the sale stays closed.
  await other.goto(saleUrl);
  await expect(other.getByText(/Diesen Kauf haben wir nicht gefunden/)).toBeVisible();
  await otherContext.close();

  // Back through the used link, the buyer is sent to the sales of this browser.
  await buyer.goto(link);
  await expect(buyer.getByText('Diese Einladung gilt nicht mehr')).toBeVisible();
  await buyer.getByRole('link', { name: 'Zu deinen Käufen' }).click();
  await expect(buyer).toHaveURL(/\/kauf$/);

  // Without an account the buyer finds the sale again in this browser.
  await buyer.goto('/kauf');
  await buyer.getByRole('link', { name: 'VW Golf 7, silber' }).click();
  await expect(buyer).toHaveURL(saleUrl);

  await page.reload();
  await expect(page.getByText('Du verkaufst (Verkäufer). Der Käufer ist dabei.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Käufer entfernen' })).toBeVisible();

  // The buyer leaves; the seller can invite again.
  await buyer.getByRole('button', { name: 'Kauf verlassen' }).click();
  await buyer.getByRole('dialog').getByRole('button', { name: 'Kauf verlassen' }).click();
  await expect(buyer).toHaveURL(/\/kauf$/);
  await expect(buyer.getByRole('link', { name: 'VW Golf 7, silber' })).toHaveCount(0);
  await buyerContext.close();

  await page.reload();
  await expect(page.getByText('Der Käufer ist noch nicht dabei.')).toBeVisible();
  await page.getByRole('button', { name: 'Link erstellen' }).click();
  await expect(page.getByLabel('Einladungslink')).not.toHaveValue(link);

  // The seller deletes the sale.
  await page.getByRole('button', { name: 'Kauf jetzt löschen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Kauf löschen' }).click();
  await expect(page).toHaveURL(/\/kauf$/);
  await expect(page.getByRole('link', { name: 'VW Golf 7, silber' })).toHaveCount(0);
});

test('an incomplete invitation link says so', async ({ page }) => {
  await page.goto('/kauf/einladung#abc');
  await expect(page.getByText('Der Link ist unvollständig')).toBeVisible();
});

test('the sale pages fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await registerFromStart(page);
  await expectNoHorizontalScroll(page);
  await startSale(page, 'Mercedes-Benz E 220 d T-Modell, obsidianschwarz');
  await expectNoHorizontalScroll(page);
});
