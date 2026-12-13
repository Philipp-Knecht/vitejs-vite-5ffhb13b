import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import pg from 'pg';
import { expectNoHorizontalScroll, uniqueEmail } from './helpers';

/** The operator's account, as `OPERATOR_EMAILS` names it in e2e/start-server.mjs. */
const OPERATOR = 'betreiber@kaufcheck.example';

async function sql(query: string, values: unknown[] = []): Promise<void> {
  const client = new pg.Client({
    connectionString:
      process.env.E2E_DATABASE_URL ??
      'postgresql://kaufcheck:kaufcheck@localhost:5432/kaufcheck_e2e',
  });
  await client.connect();
  try {
    await client.query(query, values);
  } finally {
    await client.end();
  }
}

async function register(page: Page, email: string): Promise<void> {
  await page.goto('/registrieren');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort').fill('ein-sicheres-passwort');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).not.toHaveURL(/\/registrieren$/);
}

test('the model wish list is for the operator only, who copies it and clears it', async ({
  page,
  context,
}) => {
  await sql('DELETE FROM "User" WHERE email = $1', [OPERATOR]);
  await sql('DELETE FROM "ModelDemand"');
  await sql(
    `INSERT INTO "ModelDemand" (key, "makeId", "modelId", model, asked, searched, analysed, "firstDay", "lastDay") VALUES
      ('vw|vw-arteon', 'vw', 'vw-arteon', 'Arteon', 3, 1, 0, '2026-12-01', '2026-12-09'),
      ('dacia|~bigster', 'dacia', NULL, 'Bigster', 1, 0, 0, '2026-12-05', '2026-12-05'),
      ('vw|vw-golf', 'vw', 'vw-golf', 'Golf', 1, 0, 0, '2026-11-30', '2026-11-30')`,
  );

  // Signed out: the sign-in first.
  await page.goto('/betreiber/modelle');
  await expect(page).toHaveURL(/\/anmelden$/);

  // Any other account: the page does not exist, and the account shows no way there.
  await register(page, uniqueEmail());
  await page.goto('/betreiber/modelle');
  await expect(page.getByRole('heading', { name: 'Diese Seite gibt es nicht' })).toBeVisible();
  await expect(page.getByText('Bigster')).toHaveCount(0);
  await page.goto('/konto');
  await expect(page.getByRole('heading', { name: 'Dein Konto' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Modell-Wunschliste' })).toHaveCount(0);
  await context.clearCookies();

  // The operator gets there from the account.
  await register(page, OPERATOR);
  await page.goto('/konto');
  await page.getByRole('link', { name: 'Modell-Wunschliste' }).click();
  await expect(page).toHaveURL(/\/betreiber\/modelle$/);
  await expect(page.getByRole('heading', { name: 'Modell-Wunschliste', level: 1 })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');

  const items = page.getByRole('main').getByRole('listitem');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('Volkswagen Arteon');
  await expect(items.nth(0)).toContainText(
    '4 Anfragen: 3 im Chat nachgeschlagen, 1 im Chat gesucht',
  );
  await expect(items.nth(0)).toContainText('Zuerst 01.12.2026, zuletzt 09.12.2026');
  await expect(items.nth(1)).toContainText('Dacia Bigster');
  await expect(items.nth(1)).toContainText('Nicht im Katalog – so im Chat genannt');
  await expect(items.nth(2)).toContainText('Volkswagen Golf');
  await expect(items.nth(2)).toContainText('Modellwissen vorhanden');

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Liste kopieren' }).click();
  await expect(page.getByText('Liste kopiert')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^Modell-Wunschliste von KaufCheck \(Stand \d{2}\.\d{2}\.\d{4}\)\n/);
  expect(copied).toContain(
    '1. Volkswagen Arteon: 4 Anfragen (3 im Chat nachgeschlagen, 1 im Chat gesucht), zuletzt 09.12.2026',
  );
  expect(copied).toContain(
    '2. Dacia Bigster: 1 Anfrage (1 im Chat nachgeschlagen), zuletzt 05.12.2026 – nicht im Katalog, so im Chat genannt',
  );
  expect(copied).toContain(
    '3. Volkswagen Golf: 1 Anfrage (1 im Chat nachgeschlagen), zuletzt 30.11.2026 – Modellwissen vorhanden',
  );

  await page.getByRole('button', { name: '„Volkswagen Golf“ von der Liste löschen' }).click();
  await expect(page.getByText('„Volkswagen Golf“ gelöscht')).toBeVisible();
  await expect(items).toHaveCount(2);

  // Free text named only once goes in one step; catalog models stay.
  await page.getByRole('button', { name: 'Aufräumen (1)' }).click();
  await expect(page.getByText('1 Eintrag gelöscht')).toBeVisible();
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Volkswagen Arteon');
  await expect(page.getByRole('button', { name: /Aufräumen/ })).toHaveCount(0);

  await page.setViewportSize({ width: 320, height: 640 });
  await expectNoHorizontalScroll(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});
