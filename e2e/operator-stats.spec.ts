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

test('the usage numbers are for the operator only, week by week', async ({ page, context }) => {
  await sql('DELETE FROM "User" WHERE email = $1', [OPERATOR]);
  await sql('DELETE FROM "AnalyticsEvent"');
  await sql(
    `INSERT INTO "AnalyticsEvent" (id, name, "createdAt") VALUES
      (gen_random_uuid(), 'landing_page_view', now() AT TIME ZONE 'UTC'),
      (gen_random_uuid(), 'landing_page_view', now() AT TIME ZONE 'UTC'),
      (gen_random_uuid(), 'chat_message_sent', now() AT TIME ZONE 'UTC'),
      (gen_random_uuid(), 'affiliate_clicked', now() AT TIME ZONE 'UTC')`,
  );

  // Signed out: the sign-in first.
  await page.goto('/betreiber/zahlen');
  await expect(page).toHaveURL(/\/anmelden$/);

  // Any other account: the page does not exist, and the account shows no way there.
  await register(page, uniqueEmail());
  await page.goto('/betreiber/zahlen');
  await expect(page.getByRole('heading', { name: 'Diese Seite gibt es nicht' })).toBeVisible();
  await page.goto('/konto');
  await expect(page.getByRole('heading', { name: 'Dein Konto' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Nutzungszahlen' })).toHaveCount(0);
  await context.clearCookies();

  // The operator gets there from the account.
  await register(page, OPERATOR);
  await page.goto('/konto');
  await page.getByRole('link', { name: 'Nutzungszahlen' }).click();
  await expect(page).toHaveURL(/\/betreiber\/zahlen$/);
  await expect(page.getByRole('heading', { name: 'Nutzungszahlen', level: 1 })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');

  const core = page.getByRole('region', { name: 'Vom Besuch zur Prüfung' });
  await expect(core.getByRole('columnheader')).toHaveCount(2 + 13);
  await expect(core.getByRole('columnheader').last()).toHaveText('diese Woche');
  const visits = core.getByRole('row', { name: /Startseite aufgerufen/ });
  await expect(visits.getByRole('cell').first()).toHaveText('2');
  await expect(visits.getByRole('cell').last()).toHaveText('2');
  await expect(core.getByRole('row', { name: /Nachricht an den Assistenten/ })).toBeVisible();
  await expect(core.getByRole('row', { name: /Konto angelegt/ })).toBeVisible();

  const others = page.getByRole('region', { name: 'Weitere Ereignisse' });
  await expect(others.getByRole('row')).toHaveCount(2);
  await expect(others.getByRole('row', { name: /Partnerlink angeklickt/ })).toBeVisible();
  await expect(
    page.getByText(/In diesen 13 Wochen nie gezählt: .*Kaufvertrag erstellt/),
  ).toBeVisible();

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Zahlen kopieren' }).click();
  await expect(page.getByText('Zahlen kopiert')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(
    /^Nutzungszahlen von KaufCheck \(Stand \d{2}\.\d{2}\.\d{4}, Wochen ab Montag, deutsche Zeit\)\nEreignis; Summe; Woche ab \d{2}\.\d{2}\.\d{4}/,
  );
  expect(copied).toMatch(/\nStartseite aufgerufen; 2; (0; ){12}2\n/);

  await page.setViewportSize({ width: 320, height: 640 });
  await expectNoHorizontalScroll(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});
