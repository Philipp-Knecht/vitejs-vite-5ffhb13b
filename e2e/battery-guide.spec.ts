import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import pg from 'pg';
import { expectNoHorizontalScroll } from './helpers';

async function sql<T = Record<string, unknown>>(query: string, values: unknown[] = []) {
  const client = new pg.Client({
    connectionString:
      process.env.E2E_DATABASE_URL ??
      'postgresql://kaufcheck:kaufcheck@localhost:5432/kaufcheck_e2e',
  });
  await client.connect();
  try {
    return (await client.query(query, values)).rows as T[];
  } finally {
    await client.end();
  }
}

const events = () =>
  sql<{ name: string; props: Record<string, unknown> | null }>(
    `SELECT name, props FROM "AnalyticsEvent"
     WHERE name IN ('battery_guide_used', 'seller_questions_copied') ORDER BY "createdAt", name`,
  );

test('the battery guide shows the warranty with sources, judges the stated health and copies the questions', async ({
  page,
  context,
}) => {
  await sql('DELETE FROM "AnalyticsEvent"');
  await page.goto('/e-auto-akku');
  const guide = page.getByRole('region', { name: 'Akku-Lotse' });
  await expect(guide).toBeVisible();

  await guide.getByLabel('Modell').selectOption({ label: 'Volkswagen ID.3' });
  await guide.getByLabel('Erstzulassung').fill('05/2022');
  await guide.getByLabel('Kilometerstand').fill('45.000');
  await guide.getByLabel('Akkuzustand (SoH) in %').fill('86');

  await expect(
    guide.getByRole('heading', { name: 'Garantie auf den Akku: Volkswagen ID.3' }),
  ).toBeVisible();
  const statements = guide.locator('.battery-warranty');
  await expect(statements).toHaveCount(2);
  await expect(statements.first()).toContainText(
    '8 Jahre oder 160.000 km, mindestens 70 % nutzbare Kapazität',
  );
  await expect(statements.first()).toContainText(
    'ADAC-Tabelle, angelegt 05/2021, zuletzt geändert 04/2023',
  );
  await expect(statements.first().getByRole('link', { name: /ADAC/ })).toHaveAttribute(
    'href',
    'https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/laden/elektroauto-batterie/',
  );
  await expect(statements.nth(1)).toContainText('Stand 12/2019');
  await expect(
    guide.getByText(
      'Nach dieser Angabe liefe sie, ab der Erstzulassung gerechnet, bis 05/2030 – noch 115.000 km bis zur Kilometergrenze.',
    ),
  ).toHaveCount(2);
  await expect(
    guide.getByText('86 % liegt unter dem Richtwert des ADAC für 50.000 km (92 %).', {
      exact: false,
    }),
  ).toBeVisible();
  await expect(guide.getByText(/unter der Garantiegrenze/)).toHaveCount(0);
  // First registered in 2022: no rented battery any more.
  await expect(guide.getByText('Gehört der Akku zum Auto, oder ist er gemietet?')).toHaveCount(0);

  await guide.getByLabel('Akkuzustand (SoH) in %').fill('65');
  await expect(guide.getByText(/65 % liegt unter der Garantiegrenze von 70 %/)).toBeVisible();

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await guide.getByRole('button', { name: 'Fragen kopieren' }).click();
  await expect(page.getByText('Fragen kopiert')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^1\. Gibt es ein aktuelles Batteriezertifikat/);
  expect(copied.split('\n')).toHaveLength(7);

  // A model without a statement of its own gets the general hint of the ADAC; an older car
  // the question about a rented battery.
  await guide.getByLabel('Modell').selectOption({ label: 'Tesla Model Y' });
  await expect(
    guide.getByText(/Zu diesem Modell haben wir keine Angaben mit Quelle/),
  ).toBeVisible();
  await guide.getByLabel('Erstzulassung').fill('032019');
  await expect(guide.getByText('Gehört der Akku zum Auto, oder ist er gemietet?')).toBeVisible();
  // An MG ZS from before 2021: MG's statement does not apply, the general hint does.
  await guide.getByLabel('Modell').selectOption({ label: 'MG ZS (Elektro)' });
  await expect(guide.getByText('Gilt nur für Autos mit Erstzulassung ab 01/2021.')).toBeVisible();
  await expect(guide.getByText(/Für dieses Auto gilt keine der Angaben oben/)).toBeVisible();
  await expect(guide.getByText(/eigene Garantieerklärung/)).toBeVisible();

  // An unfinished date is checked only when the field is left.
  const registration = guide.getByLabel('Erstzulassung');
  const error = guide.getByText('Bitte als Monat/Jahr eingeben, etwa 05/2021.');
  await registration.fill('2019');
  await expect(error).toHaveCount(0);
  await registration.blur();
  await expect(error).toBeVisible();
  await expect(registration).toHaveAttribute('aria-invalid', 'true');
  await registration.fill('05/2099');
  await registration.blur();
  await expect(
    guide.getByText('Die Erstzulassung kann nicht in der Zukunft liegen.'),
  ).toBeVisible();

  // A model that is not listed still gets the general hint, the check of the state of health
  // and the questions.
  await guide.getByLabel('Modell').selectOption({ label: 'Anderes Modell' });
  await expect(
    guide.getByRole('heading', { name: 'Garantie auf den Akku', exact: true }),
  ).toBeVisible();
  await expect(
    guide.getByText(/Zu anderen Modellen haben wir keine Angaben mit Quelle/),
  ).toBeVisible();
  await expect(guide.getByText(/65 % liegt unter dem Richtwert des ADAC/)).toBeVisible();
  await expect(guide.getByRole('button', { name: 'Fragen kopieren' })).toBeVisible();

  // Counted once per visit, without the inputs.
  await expect
    .poll(async () => (await events()).map((event) => event.name))
    .toEqual(['battery_guide_used', 'seller_questions_copied']);
  const [used, copiedEvent] = await events();
  expect(used?.props ?? {}).toEqual({});
  expect(copiedEvent?.props).toEqual({ count: 7, placement: 'battery' });

  await page.setViewportSize({ width: 320, height: 640 });
  await expectNoHorizontalScroll(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});
