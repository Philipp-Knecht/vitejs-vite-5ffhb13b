import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import pg from 'pg';
import { expectNoHorizontalScroll } from './helpers';

/** The operator's account, as `OPERATOR_EMAILS` names it in e2e/start-server.mjs. */
const OPERATOR = 'betreiber@kaufcheck.example';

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

/** The test page events stored so far, oldest first. */
const conceptEvents = () =>
  sql<{ name: string; props: Record<string, string> }>(
    `SELECT name, props FROM "AnalyticsEvent" WHERE name LIKE 'concept_%' ORDER BY "createdAt", name`,
  );

async function register(page: Page, email: string): Promise<void> {
  await page.goto('/registrieren');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort').fill('ein-sicheres-passwort');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).not.toHaveURL(/\/registrieren$/);
}

test('the test page and the battery guide are prerendered guides, open to search engines and linked', async ({
  request,
  browser,
}) => {
  for (const [path, heading, box] of [
    ['/privat-kaufen-verkaufen', 'Auto privat kaufen oder verkaufen', 'In Arbeit'],
    ['/e-auto-akku', 'Gebrauchtes E-Auto: Akku einschätzen', 'Akku-Lotse'],
  ] as const) {
    const response = await request.get(`${path}?k=forum`);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain('data-prerendered="true"');
    expect(html).not.toContain('noindex');
    expect(html).toMatch(new RegExp(`<link rel="canonical" href="[^"]*${path}" />`));
    expect(html).toContain(heading);
    expect(html).toContain(box);
  }
  // The battery page is no test page any more.
  expect(await (await request.get('/e-auto-akku')).text()).not.toContain('In Arbeit');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/privat-kaufen-verkaufen</loc>');
  expect(sitemap).toContain('/e-auto-akku</loc>');
  // Other guides link to them, in the footer and under „Weitere Ratgeber“.
  const guide = await (await request.get('/auto-ummelden')).text();
  expect(guide.match(/href="\/privat-kaufen-verkaufen"/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  expect(guide.match(/href="\/e-auto-akku"/g)?.length ?? 0).toBeGreaterThanOrEqual(2);

  // The guide is there without JavaScript, too.
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/e-auto-akku');
  await expect(page.getByRole('heading', { name: 'Akkuzustand (SoH) einordnen' })).toBeVisible();
  await expect(
    page.getByRole('table', { name: 'Richtwerte des ADAC für den Akkuzustand' }),
  ).toBeVisible();
  await context.close();
});

test('a visit and a click on „Starten“ are counted with the channel, nothing else', async ({
  page,
  context,
}) => {
  await sql('DELETE FROM "User" WHERE email = $1', [OPERATOR]);
  await sql('DELETE FROM "AnalyticsEvent"');
  // As in production until the operator switches the shared sale on: then the test page counts.
  await page.route('**/api/config', async (route) => {
    const response = await route.fetch();
    const config = (await response.json()) as { features: Record<string, unknown> };
    await route.fulfill({
      response,
      json: { ...config, features: { ...config.features, privateSale: false } },
    });
  });

  // The battery page was a test page until its feature was built: nothing is counted there.
  await page.goto('/e-auto-akku?k=forum');
  await expect(page.getByRole('heading', { name: 'Akku-Lotse' })).toBeVisible();
  await page.goto('/privat-kaufen-verkaufen?k=forum');
  await expect(page.getByText('In Arbeit', { exact: true })).toBeVisible();
  await expect
    .poll(conceptEvents)
    .toEqual([
      { name: 'concept_page_view', props: { path: '/privat-kaufen-verkaufen', channel: 'forum' } },
    ]);

  await page.getByRole('button', { name: 'Starten' }).click();
  const done = page.getByRole('heading', { name: 'Kommt bald' });
  await expect(done).toBeVisible();
  await expect(page.locator('.concept-start__done')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Starten' })).toHaveCount(0);
  await expect(
    page.locator('.concept-start__done').getByRole('link', { name: 'Inserat prüfen' }),
  ).toBeVisible();
  await expect.poll(conceptEvents).toEqual([
    { name: 'concept_page_view', props: { path: '/privat-kaufen-verkaufen', channel: 'forum' } },
    {
      name: 'concept_start_clicked',
      props: { path: '/privat-kaufen-verkaufen', channel: 'forum' },
    },
  ]);

  // An unknown channel counts as direct.
  await page.goto('/privat-kaufen-verkaufen?k=newsletter');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Auto privat kaufen');
  await expect
    .poll(async () => (await conceptEvents()).at(-1))
    .toEqual({
      name: 'concept_page_view',
      props: { path: '/privat-kaufen-verkaufen', channel: 'direkt' },
    });

  // The operator sees the visits and clicks per page and channel.
  await register(page, OPERATOR);
  await page.goto('/betreiber/zahlen');
  await expect(page.getByRole('heading', { name: 'Testseite', exact: true })).toBeVisible();
  const sale = page.getByRole('region', {
    name: 'Privat kaufen und verkaufen (gemeinsamer Kauf-Raum)',
  });
  await expect(sale.getByRole('row', { name: /Forum/ }).getByRole('cell')).toHaveText([
    '1',
    '1',
    '100 %',
  ]);
  await expect(
    sale.getByRole('row', { name: /Direkt oder ohne Kanal/ }).getByRole('cell'),
  ).toHaveText(['1', '0', '0 %']);
  await expect(sale.getByRole('row', { name: /Gesamt/ }).getByRole('cell')).toHaveText([
    '2',
    '1',
    '50 %',
  ]);
  await expect(page.getByText(/Ziel noch nicht erreicht \(2 von 300 Aufrufen/)).toHaveCount(1);
  await expect(page.getByRole('region', { name: /Akku-Lotse/ })).toHaveCount(0);
  // The shared sale against Schwelle 2: nothing yet.
  const funnel = page.getByRole('region', { name: 'Privatkauf-Begleiter' });
  await expect(funnel.getByRole('row', { name: /Käufe angelegt/ }).getByRole('cell')).toHaveText(
    '0',
  );
  await expect(page.getByText(/Ziel noch nicht erreicht \(0 von 30 Käufen/)).toBeVisible();

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Zahlen kopieren' }).click();
  await expect(page.getByText('Zahlen kopiert')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(
    /\nPrivat kaufen und verkaufen \(gemeinsamer Kauf-Raum\); Forum; 1; 1; 100\s%\n/,
  );
  expect(copied).toContain('\nKäufe angelegt; 0\n');

  // Last, since each visit counts: both pages on a small phone.
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/privat-kaufen-verkaufen', '/e-auto-akku']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      results.violations.map((violation) => violation.id),
      path,
    ).toEqual([]);
  }
});
