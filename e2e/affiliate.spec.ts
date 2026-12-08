import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, makePro, PASTED_LISTING, uniqueEmail } from './helpers';

test('the insurance comparison link is labelled, plain and gone with Pro', async ({
  page,
  request,
}) => {
  // Not part of the prerendered page: the plan is unknown there.
  const html = await (await request.get('/autokosten-im-monat')).text();
  expect(html).not.toContain('partner.example');

  await page.goto('/autokosten-im-monat');
  const ad = page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' });
  await expect(ad).toHaveCount(1);
  const link = ad.getByRole('link', {
    name: /^Kfz-Versicherungen bei Beispielportal vergleichen\*/,
  });
  await expect(link).toHaveAttribute('href', 'https://partner.example/kfz-vergleich?pid=e2e');
  await expect(link).toHaveAttribute('rel', 'sponsored noopener');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAccessibleDescription(/^\*Affiliate-Link: Kommt über diesen Link/);
  const results = await new AxeBuilder({ page })
    .include('.affiliate')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);

  for (const path of ['/auto-ummelden', '/gebrauchtwagen-kaufen']) {
    await page.goto(path);
    await expect(page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(
      1,
    );
  }

  await page.goto('/datenschutz');
  await expect(page.getByRole('heading', { name: 'Affiliate-Links' })).toBeVisible();

  const email = uniqueEmail();
  await page.goto('/registrieren');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort').fill('ein-sicheres-passwort');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).not.toHaveURL(/\/registrieren$/);
  await page.goto('/autokosten-im-monat');
  await expect(page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(1);
  await makePro(email);
  await page.reload();
  // Plan and configuration are loaded once the bar is there and offers no upgrade, and
  // /api/config was fetched.
  await expect(page.getByRole('button', { name: 'Menü öffnen' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Upgraden' })).toHaveCount(0);
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((entry) => entry.name.includes('/api/config')),
  );
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  await expect(page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(0);
});

test('a configuration cached before affiliate links and own ads existed still renders', async ({
  page,
}) => {
  // The browser or the offline copy may still hold /api/config from before the field.
  await page.route('**/api/config', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    delete body.affiliates;
    delete body.sponsors;
    await route.fulfill({ response, json: body });
  });
  // Each page on only once its configuration came: leaving earlier disposes the request
  // the handler still reads.
  let config = page.waitForResponse('**/api/config');
  await page.goto('/datenschutz');
  await config;
  await expect(page.getByRole('heading', { name: 'Grundsatz' })).toBeVisible();
  config = page.waitForResponse('**/api/config');
  await page.goto('/autokosten-im-monat');
  await config;
  await expect(page.getByRole('heading', { name: 'So sparst du' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(0);
});

test('the vehicle history link is labelled, plain, apart from the recall check, and gone with Pro', async ({
  page,
  request,
}) => {
  // Not part of the prerendered page: the plan is unknown there.
  expect(await (await request.get('/gebrauchtwagen-checkliste')).text()).not.toContain(
    'history.example',
  );
  await page.goto('/gebrauchtwagen-checkliste');
  const ad = page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' });
  await expect(ad).toHaveCount(1);
  const link = ad.getByRole('link', {
    name: /^Kostenpflichtigen Bericht zur Fahrzeughistorie bei Beispielhistorie abrufen\*/,
  });
  await expect(link).toHaveAttribute('href', 'https://history.example/check?aff=e2e');
  await expect(link).toHaveAttribute('rel', 'sponsored noopener');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAccessibleDescription(
    /Ein solcher Bericht enthält nur, was in den Datenquellen des Anbieters erfasst ist/,
  );
  const results = await new AxeBuilder({ page })
    .include('.affiliate')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);

  await page.goto('/inserat-pruefen');
  await page.getByLabel('Inseratstext oder Link zum Auto-Inserat').fill(PASTED_LISTING);
  await page.getByRole('button', { name: 'Inserat prüfen' }).click();
  await expect(page).toHaveURL(/\/analyse\//);
  const check = page.url();
  await expect(page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(1);
  // Not inside the recall check with its official steps and warnings.
  await expect(
    page.getByRole('region', { name: 'Rückrufe prüfen' }).locator('.affiliate'),
  ).toHaveCount(0);
  // No FIN in the listing: the plain link.
  await expect(
    page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' }).getByRole('link'),
  ).toHaveAttribute('href', 'https://history.example/check?aff=e2e');

  // A listing that names its FIN: the link takes it along, and the note says so.
  await page.goto('/inserat-pruefen');
  await page
    .getByLabel('Inseratstext oder Link zum Auto-Inserat')
    .fill(`${PASTED_LISTING}\nFIN: WVWZZZ1KZEW123456`);
  await page.getByRole('button', { name: 'Inserat prüfen' }).click();
  await expect(page).toHaveURL(/\/analyse\//);
  const withVin = page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' });
  await expect(withVin.getByRole('link')).toHaveAttribute(
    'href',
    'https://history.example/check?aff=e2e&vin=WVWZZZ1KZEW123456',
  );
  await expect(withVin.getByRole('link')).toHaveAccessibleDescription(
    /Der Link gibt die FIN aus dem Inserat \(WVWZZZ1KZEW123456\) an Beispielhistorie weiter/,
  );

  await page.goto('/datenschutz');
  await expect(
    page.getByText(/kostenpflichtigen Berichten über die Fahrzeughistorie bei Beispielhistorie/),
  ).toBeVisible();
  await expect(
    page.getByText(/enthält der Link zu Beispielhistorie in der Prüfung diese FIN/),
  ).toBeVisible();

  const email = uniqueEmail();
  await page.goto('/registrieren');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort').fill('ein-sicheres-passwort');
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).not.toHaveURL(/\/registrieren$/);
  await makePro(email);
  // Pro members see it too: a possibility, not an advertisement banner (Pro promises no ad slots).
  for (const path of ['/gebrauchtwagen-checkliste', new URL(check).pathname]) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Menü öffnen' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Upgraden' })).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(
      1,
    );
  }
  await page.goto('/datenschutz');
  await expect(
    page.getByText(/Fahrzeughistorie bei Beispielhistorie \(auch mit KaufCheck Pro\)/),
  ).toBeVisible();
});

test('a FIN read from a vehicle registration in the chat goes into the history link, and only a plausible one', async ({
  page,
}) => {
  // What the model reads from a photo is the model's: the answer is stubbed here, the tool
  // that turns it into this card is tested in the API.
  const vin = 'WVWZZZ1KZAW123456';
  const answer = 'Bitte vergleich die Werte mit dem Original.';
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      contentType: 'application/x-ndjson',
      body: `${[
        { type: 'tool', label: 'Übernehme die Werte aus dem Fahrzeugschein', status: 'started' },
        { type: 'tool', label: 'Übernehme die Werte aus dem Fahrzeugschein', status: 'completed' },
        {
          type: 'card',
          card: {
            type: 'registration',
            title: 'VOLKSWAGEN Golf',
            facts: [
              { label: 'Erstzulassung (B)', value: '01.03.2016' },
              { label: 'FIN (E)', value: vin },
            ],
            vin,
          },
        },
        { type: 'text', delta: answer },
        {
          type: 'done',
          turn: { role: 'assistant', content: answer },
          replaceUserMessage: null,
          jumps: [],
          usage: { used: 1, limit: 10, resetsOn: '2099-01-01' },
          fallbackModel: false,
        },
      ]
        .map((event) => JSON.stringify(event))
        .join('\n')}\n`,
    }),
  );
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await chat
    .getByLabel('Nachricht an den KI-Assistenten von KaufCheck')
    .fill('Was steht in meinem Fahrzeugschein?');
  await chat.getByRole('button', { name: 'Senden' }).click();
  const card = chat.locator('article.chat-card').filter({ hasText: 'Fahrzeugschein' });
  await expect(card.getByRole('heading', { name: 'VOLKSWAGEN Golf' })).toBeVisible();
  await expect(card.getByText('01.03.2016', { exact: true })).toBeVisible();
  await expect(
    card.getByText('Von der KI aus deinem Foto gelesen – bitte mit dem Original vergleichen.'),
  ).toBeVisible();
  // Advertising below the answer's cards, not inside KaufCheck's card.
  await expect(card.locator('.affiliate')).toHaveCount(0);
  const link = chat
    .getByRole('complementary', { name: 'Werbung: Affiliate-Link' })
    .getByRole('link', {
      name: /^Kostenpflichtigen Bericht zur Fahrzeughistorie bei Beispielhistorie abrufen\*/,
    });
  await expect(link).toHaveAttribute('href', `https://history.example/check?aff=e2e&vin=${vin}`);
  await expect(link).toHaveAttribute('rel', 'sponsored noopener');
  await expect(link).toHaveAccessibleDescription(
    /Der Link gibt die FIN von deinem Foto des Fahrzeugscheins \(WVWZZZ1KZAW123456\) an Beispielhistorie weiter.*Vergleich sie vorher mit dem Fahrzeugschein/,
  );
  await expectNoHorizontalScroll(page);
  const results = await new AxeBuilder({ page })
    .include('.chat-message--assistant')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);

  // A card changed on the device puts nothing into the link.
  let stored = vin;
  for (const changed of [`${vin}&x=1`, vin.toLowerCase()]) {
    await page.evaluate(
      ([from, to]) => {
        const chats = localStorage.getItem('kaufcheck:chats') ?? '';
        localStorage.setItem('kaufcheck:chats', chats.replace(`"vin":"${from}"`, `"vin":"${to}"`));
      },
      [stored, changed],
    );
    stored = changed;
    await page.reload();
    await expect(card.getByRole('heading', { name: 'VOLKSWAGEN Golf' })).toBeVisible();
    await expect(chat.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(
      0,
    );
  }

  await page.goto('/datenschutz');
  await expect(
    page.getByText(/die der Assistent aus dem Foto eines Fahrzeugscheins gelesen hat/),
  ).toBeVisible();
});

test('a configuration cached before the vehicle history link still shows the insurance link', async ({
  page,
}) => {
  await page.route('**/api/config', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { affiliates: Record<string, unknown> };
    delete body.affiliates.vehicleHistory;
    await route.fulfill({ response, json: body });
  });
  await page.goto('/gebrauchtwagen-checkliste');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((entry) => entry.name.includes('/api/config')),
  );
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  await expect(page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(0);
  await page.goto('/autokosten-im-monat');
  await expect(page.getByRole('complementary', { name: 'Werbung: Affiliate-Link' })).toHaveCount(1);
  await page.goto('/datenschutz');
  await expect(page.getByText(/Vergleich von Kfz-Versicherungen bei Beispielportal/)).toBeVisible();
  await expect(page.getByText(/Fahrzeughistorie bei/)).toHaveCount(0);
});
