import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ADVISOR_AVAILABLE, expectNoHorizontalScroll, PASTED_LISTING } from './helpers';

/** The scripted development model answers (AI_PROVIDER=mock): fixed rules, no KI. */
test('the assistant computes a financing from its form and keeps the conversation on reload', async ({
  page,
}) => {
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await expect(
    chat.getByText('Willkommen bei KaufCheck, deinem KI-Assistenten für den Gebrauchtwagenkauf!'),
  ).toBeVisible();
  await expect(chat.getByText('Entwicklungsmodus: feste Regeln statt KI.')).toBeVisible();
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');

  // Asked for in the chat, the assistant brings its form; sent, the focus is back in the input.
  await input.fill('Ich möchte eine Finanzierung rechnen');
  await input.press('Enter');
  const form = chat.getByRole('form', { name: 'Finanzierung rechnen' });
  await form.getByLabel('Kaufpreis in €').fill('12000');
  await form.getByLabel('Anzahlung in €').fill('2000');
  await form.getByRole('button', { name: 'Absenden' }).click();
  await expect(input).toBeFocused();

  await expect(
    chat.getByText(
      'Finanzierung berechnen: Kaufpreis 12.000 €, Anzahlung 2.000 €, Laufzeit 48 Monate',
    ),
  ).toBeVisible();
  const card = chat.locator('.chat-card').filter({ hasText: 'Finanzierung' });
  await expect(card.getByText(/im Monat$/)).toBeVisible();
  await expect(card.getByText('10.000 €')).toBeVisible();
  await expect(card.getByText(/Durchschnittszins der Bundesbank/)).toBeVisible();
  // With plenty left today, no count is in the way.
  await expect(chat.getByText(/Heute noch \d+ von 15 Nachrichten/)).toHaveCount(0);
  // In a conversation, the required links are in the menu, at its top (§§ 312k, 356a BGB).
  await expect(page.getByRole('navigation', { name: 'Rechtliches', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  const menuLegal = page
    .getByRole('dialog', { name: /Menü/ })
    .getByRole('navigation', { name: 'Rechtliches im Menü' });
  for (const name of [
    'Impressum',
    'Datenschutz',
    'AGB',
    'Verträge hier kündigen',
    'Vertrag widerrufen',
  ])
    await expect(menuLegal.getByRole('link', { name, exact: true })).toBeVisible();
  expect(await menuLegal.evaluate((nav) => nav.previousElementSibling)).toBeNull();
  await page.keyboard.press('Escape');
  // Screen readers get the finished answer once, with what the cards show.
  await expect(chat.getByRole('status')).toContainText('Darunter: Finanzierung');
  // Not happy with the answer? The calculator is one tap away.
  await expect(
    chat.getByRole('link', { name: 'Im Finanzierungsrechner selbst rechnen' }),
  ).toHaveAttribute('href', '/kfz-steuer-rechner#finanzierung');

  // The conversation survives a reload in this tab; „Neuer Chat“ starts another one.
  await page.reload();
  await expect(chat.locator('.chat-card').filter({ hasText: 'Finanzierung' })).toBeVisible();
  await page.getByRole('button', { name: 'Neuer Chat' }).click();
  await expect(
    chat.getByText('Willkommen bei KaufCheck, deinem KI-Assistenten für den Gebrauchtwagenkauf!'),
  ).toBeVisible();
  await expect(input).toBeFocused();
  // An empty chat has them again, under its suggestions.
  await expect(
    chat.getByRole('navigation', { name: 'Rechtliches', exact: true }).getByRole('link', {
      name: 'Verträge hier kündigen',
    }),
  ).toBeVisible();

  // Too long for one message: said, not cut off.
  await input.fill('x'.repeat(20_001));
  await expect(chat.getByText(/Der Text ist zu lang: höchstens 20\.000 Zeichen/)).toBeVisible();
  await expect(chat.getByRole('button', { name: 'Senden' })).toBeDisabled();
});

test('the start page is prerendered with the empty chat, so nothing jumps', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('data-prerendered="true"');
  expect(html).toContain(
    'Willkommen bei KaufCheck, deinem KI-Assistenten für den Gebrauchtwagenkauf!',
  );
});

test('the assistant checks a pasted listing and links to the full check', async ({ page }) => {
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck').fill(PASTED_LISTING);
  await chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck').press('Enter');

  const card = chat.locator('.chat-card--analysis');
  await expect(card.getByRole('heading', { name: 'VW Golf 1.4 TSI Highline' })).toBeVisible();
  await expect(card.getByText('8.450 € VB')).toBeVisible();
  // A pasted listing and its card fit a phone screen.
  await page.setViewportSize({ width: 360, height: 780 });
  await expectNoHorizontalScroll(page);
  await chat.getByRole('link', { name: 'Ganze Prüfung öffnen' }).click();
  await expect(page).toHaveURL(/\/analyse\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('VW Golf');
});

test('the assistant knows the researched models and builds marketplace searches', async ({
  page,
}) => {
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  await input.fill('Welche Schwachstellen hat der Golf?');
  await input.press('Enter');
  await expect(chat.locator('.chat-card').filter({ hasText: 'Modellwissen' })).toBeVisible();
  await expect(chat.getByRole('link', { name: 'Alle Schwachstellen mit Quellen' })).toHaveAttribute(
    'href',
    '/modelle/vw-golf',
  );

  await input.fill('Such mir einen Golf');
  await input.press('Enter');
  const search = chat.locator('.chat-card').filter({ hasText: 'Suche' });
  await expect(search.getByRole('link', { name: /mobile\.de/ })).toHaveAttribute(
    'href',
    /^https:\/\/suchen\.mobile\.de\//,
  );
  await expect(chat.getByRole('link', { name: 'Suche bei KaufCheck anpassen' })).toHaveAttribute(
    'href',
    /^\/auto-finden\?marke=vw&modell=vw-golf/,
  );
});

test('the start page is the assistant: a listing goes straight into the chat', async ({ page }) => {
  await page.goto('/');
  // Like a chat app: the assistant fills the screen, the page itself does not scroll.
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'Häufige Fragen' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Upgraden' })).toHaveAttribute('href', '/pro');
  const { scrollHeight, innerHeight } = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(scrollHeight).toBeLessThanOrEqual(innerHeight);
  // The required links and the contract buttons stay on the page (§§ 312k, 356a BGB).
  const legal = page.getByRole('navigation', { name: 'Rechtliches' });
  for (const name of ['Impressum', 'Datenschutz', 'Verträge hier kündigen', 'Vertrag widerrufen'])
    await expect(legal.getByRole('link', { name })).toBeVisible();
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  // Three and a half answers show; the list scrolls in itself to the others.
  const starters = chat.getByRole('list', { name: 'Wo stehst du gerade?' });
  await expect(starters.getByRole('listitem')).toHaveCount(6);
  const box = await starters.evaluate((element) => ({
    visible: element.clientHeight,
    content: element.scrollHeight,
    item: element.querySelector('li')?.getBoundingClientRect().height ?? 0,
  }));
  expect(box.content).toBeGreaterThan(box.visible);
  expect(box.visible / box.item).toBeGreaterThan(3.4);
  expect(box.visible / box.item).toBeLessThan(4.1);
  await starters
    .getByRole('button', { name: 'Ich will Kosten ausrechnen' })
    .scrollIntoViewIfNeeded();
  await expect(
    starters.getByRole('button', { name: 'Ich weiß noch nicht, was ich will' }),
  ).not.toBeInViewport();
  await starters
    .getByRole('button', { name: 'Ich will ein Inserat prüfen' })
    .scrollIntoViewIfNeeded();
  await chat.getByRole('button', { name: 'Ich will ein Inserat prüfen' }).click();
  await chat.getByRole('button', { name: 'Von mobile.de, AutoScout24 & Co.' }).click();
  await expect(
    chat
      .getByRole('region', { name: 'Gesprächsverlauf' })
      .getByText(/füg ihn unten ins Eingabefeld ein/),
  ).toBeVisible();
  // Screen readers hear the hint too.
  await expect(chat.getByRole('status')).toContainText('füg ihn unten ins Eingabefeld ein');
  await expect(chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck')).toBeFocused();
  await expect(chat.getByRole('form')).toHaveCount(0);
});

test('past chats stay on this device and open from the menu', async ({ page }) => {
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  await input.fill('Welche Schwachstellen hat der Golf?');
  await input.press('Enter');
  await expect(chat.locator('.chat-card').filter({ hasText: 'Modellwissen' })).toBeVisible();

  await page.getByRole('button', { name: 'Neuer Chat' }).click();
  await input.fill('Such mir einen Golf');
  await input.press('Enter');
  await expect(chat.locator('.chat-card').filter({ hasText: 'Suche' })).toBeVisible();

  // A new tab starts a new chat; the menu lists both, the newest first.
  const other = await page.context().newPage();
  await other.goto('/');
  const otherChat = other.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await expect(otherChat.getByText('Wo stehst du gerade?')).toBeVisible();
  await other.getByRole('button', { name: 'Menü öffnen' }).click();
  const menu = other.getByRole('dialog', { name: /Menü/ });
  const chats = menu.getByRole('region', { name: 'Chats' });
  await expect(chats.getByRole('button', { name: /^(Such mir|Welche Schwach)/ })).toHaveText([
    'Such mir einen Golf',
    'Welche Schwachstellen hat der Golf?',
  ]);
  await chats
    .getByRole('button', { name: 'Welche Schwachstellen hat der Golf?', exact: true })
    .click();
  await expect(menu).toBeHidden();
  await expect(otherChat.locator('.chat-card').filter({ hasText: 'Modellwissen' })).toBeVisible();
  // Opened again, it is not read out again: only which chat it is.
  await expect(otherChat.getByRole('status')).toHaveText(
    'Chat „Welche Schwachstellen hat der Golf?“ geöffnet.',
  );

  // Deleted in one tab, gone in the other.
  await other.getByRole('button', { name: 'Menü öffnen' }).click();
  await chats
    .getByRole('button', { name: 'Chat „Welche Schwachstellen hat der Golf?“ löschen' })
    .click();
  await expect(
    chats.getByRole('button', { name: 'Welche Schwachstellen hat der Golf?' }),
  ).toHaveCount(0);
  await other.keyboard.press('Escape');
  await expect(otherChat.getByText('Wo stehst du gerade?')).toBeVisible();
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  const firstMenu = page.getByRole('dialog', { name: /Menü/ });
  await expect(firstMenu.locator('.drawer__chat')).toHaveText(['Such mir einen Golf']);

  // „Alle Chats löschen“ asks first.
  await firstMenu.getByRole('button', { name: 'Alle Chats löschen' }).click();
  await firstMenu.getByRole('button', { name: 'Ja, löschen' }).click();
  await expect(firstMenu.getByText(/Noch keine Chats/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(chat.getByText('Wo stehst du gerade?')).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem('kaufcheck:chats'))).toBeNull();
});

test('on every other page the menu opens a past chat, and „Neuer Chat“ starts one', async ({
  page,
}) => {
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  await input.fill('Such mir einen Golf');
  await input.press('Enter');
  await expect(chat.locator('.chat-card').filter({ hasText: 'Suche' })).toBeVisible();

  await page.goto('/auto-finden');
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  const menu = page.getByRole('dialog', { name: /Menü/ });
  await menu
    .getByRole('region', { name: 'Chats' })
    .getByRole('button', { name: 'Such mir einen Golf', exact: true })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toBeVisible();
  // Announced as on the start page itself.
  await expect(chat.getByRole('status')).toHaveText('Chat „Such mir einen Golf“ geöffnet.');

  // „Chat“ in the menu leads back to the chat that was open.
  await page.goto('/auto-finden');
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  await expect(menu.getByRole('link', { name: 'Auto finden' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await menu.getByRole('link', { name: 'Chat', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toBeVisible();

  await page.goto('/auto-finden');
  await page.getByRole('button', { name: 'Neuer Chat' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(chat.getByText('Wo stehst du gerade?')).toBeVisible();
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toHaveCount(0);
  await expect(chat.getByRole('status')).toHaveText('Neuer Chat.');
  // A reload keeps the new chat: the request is not repeated.
  await page.reload();
  await expect(chat.getByText('Wo stehst du gerade?')).toBeVisible();
});

test('a temporary chat is not kept and does not show among the chats', async ({ page }) => {
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const toggle = page.getByRole('button', { name: 'Temporärer Chat' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(
    chat.getByText(/^Temporärer Chat\. Er wird nicht auf diesem Gerät gespeichert/),
  ).toBeVisible();
  await expect(chat.getByRole('status')).toHaveText(
    /^Temporärer Chat: Er wird nicht auf diesem Gerät gespeichert/,
  );
  // Off and on again before the first message; what is typed stays.
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  await input.fill('Such mir');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(chat.getByText(/^Willkommen bei KaufCheck/)).toBeVisible();
  await toggle.click();
  await expect(input).toHaveValue('Such mir');

  await input.fill('Such mir einen Golf');
  await input.press('Enter');
  await expect(chat.locator('.chat-card').filter({ hasText: 'Suche' })).toBeVisible();
  // During the conversation: a note above it, „Neuer Chat“ instead of the switch.
  await expect(chat.locator('.chat__temporary')).toBeVisible();
  await expect(toggle).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Neuer Chat' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kaufcheck:chats'))).not.toContain(
    'Such mir einen Golf',
  );
  const menu = page.getByRole('dialog', { name: /Menü/ });
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  await expect(menu.getByText(/Noch keine Chats/)).toBeVisible();

  // Still there after a look at another page.
  await menu.getByRole('link', { name: 'Auto finden' }).click();
  await expect(page).toHaveURL(/\/auto-finden$/);
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  await menu.getByRole('link', { name: 'Chat', exact: true }).click();
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toBeVisible();
  await expect(chat.locator('.chat__temporary')).toBeVisible();

  // Gone with a reload; the next chat is a normal one.
  await page.reload();
  await expect(chat.getByText(/^Willkommen bei KaufCheck/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Temporärer Chat' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('the guided start asks one question at a time and hands suitable models to the assistant', async ({
  page,
}) => {
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await chat.getByRole('button', { name: 'Ich weiß noch nicht, was ich will' }).click();
  // The next question is read out, with how far it is.
  await expect(chat.getByText('Wie viel möchtest du höchstens ausgeben?')).toBeFocused();
  await expect(chat.locator('.chat__guide-progress')).toHaveText('Frage 1 von 7');
  // Screen readers hear it with the question.
  await expect(chat.locator('.chat__welcome-title')).toHaveText(
    'Frage 1 von 7: Wie viel möchtest du höchstens ausgeben?',
  );
  await chat.getByRole('button', { name: 'Zurück' }).click();
  await expect(chat.getByText('Wo stehst du gerade?')).toBeFocused();
  await chat.getByRole('button', { name: 'Ich weiß noch nicht, was ich will' }).click();

  for (const answer of [
    'bis 15.000 €',
    'Familie und Alltag',
    '3–4 Personen',
    'Weiß ich nicht',
    'Nein oder weiß nicht',
    'Automatik',
    'Zuverlässigkeit',
  ])
    await chat.getByRole('button', { name: answer, exact: true }).click();
  await expect(
    chat.getByText(
      'Deine Angaben: bis 15.000 € · Familie und Alltag · 3–4 Personen · kann nicht laden · Automatik · am wichtigsten: Zuverlässigkeit',
    ),
  ).toBeVisible();
  // So far KaufCheck asked by itself: no message, nothing kept.
  expect(await page.evaluate(() => localStorage.getItem('kaufcheck:chats'))).toBeNull();
  if (ADVISOR_AVAILABLE)
    await expect(chat.getByRole('link', { name: 'Im Auto-Berater ansehen' })).toHaveAttribute(
      'href',
      /^\/auto-berater\?budget=15000&nutzung=familie&personen=4&laden=nein&getriebe=automatik&prio=zuverlaessigkeit$/,
    );

  // Suitable models: now the assistant, with everything answered.
  await chat.getByRole('button', { name: 'Ja, passende Modelle zeigen' }).click();
  await expect(
    chat.getByText(
      'Welches Auto passt zu mir? bis 15.000 €, Familie und Alltag, 3–4 Personen, kann nicht laden, Automatik, am wichtigsten: Zuverlässigkeit.',
    ),
  ).toBeVisible();
  await expect(chat.locator('.chat-card').filter({ hasText: 'Passende Modelle' })).toBeVisible();
  // With a message in the chat, the questions are gone.
  await expect(chat.getByText('Wo stehst du gerade?')).toHaveCount(0);

  // Other ways end in a page of KaufCheck, without the assistant.
  await page.getByRole('button', { name: 'Neuer Chat' }).click();
  await chat.getByRole('button', { name: 'Ich habe schon ein Auto' }).click();
  await chat.getByRole('link', { name: 'Rückrufe prüfen' }).click();
  await expect(page).toHaveURL(/\/auto-rueckruf-pruefen$/);
});

test('the frequent questions have their own page', async ({ page }) => {
  await page.goto('/haeufige-fragen');
  await expect(page.getByRole('heading', { level: 1, name: 'Häufige Fragen' })).toBeVisible();
  await page.getByText('Was passiert mit meinen Daten?').click();
  await expect(
    page.getByText(/deine Chats speichert nur dein Browser auf diesem Gerät/),
  ).toBeVisible();
});

test('a count used up for one plan does not block another, and old chats leave the device', async ({
  page,
}) => {
  const old = Date.now() - 40 * 24 * 60 * 60 * 1000;
  const store = (plan: string) =>
    JSON.stringify({
      version: 2,
      chats: [
        {
          id: 'kold',
          title: 'Ein alter Chat',
          updatedAt: old,
          items: [{ id: 'c1', role: 'user', text: 'Ein alter Chat' }],
          history: [],
        },
      ],
      usage: { used: 15, limit: 15, resetsOn: '2999-01-01', plan },
    });
  // Used up without an account: blocked.
  await page.addInitScript(
    (value) => localStorage.setItem('kaufcheck:chats', value),
    store('anonymous'),
  );
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await expect(chat.getByText(/Für heute sind alle 15 Nachrichten verbraucht/)).toBeVisible();
  // A chat 40 days old is gone from the device, not only from the menu.
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('kaufcheck:chats') ?? ''))
    .not.toContain('Ein alter Chat');

  // Counted for another plan (say, before signing up): it does not apply.
  const other = await page.context().newPage();
  await other.addInitScript(
    (value) => localStorage.setItem('kaufcheck:chats', value),
    store('free'),
  );
  await other.goto('/');
  const otherChat = other.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await otherChat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck').fill('Hallo');
  await expect(otherChat.getByRole('button', { name: 'Senden' })).toBeEnabled();
  await expect(otherChat.getByText(/verbraucht|Heute noch/)).toHaveCount(0);
});

test('with few messages left today, the count shows above the input', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'kaufcheck:chats',
      JSON.stringify({
        version: 2,
        chats: [],
        usage: { used: 11, limit: 15, resetsOn: '2999-01-01', plan: 'anonymous' },
      }),
    ),
  );
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const count = chat.getByText('Heute noch 4 von 15 Nachrichten.', { exact: true });
  await expect(count).toBeVisible();
  const above = await count.boundingBox();
  const input = await chat.locator('.chat__composer').boundingBox();
  expect(above && input && above.y + above.height).toBeLessThanOrEqual(input?.y ?? 0);
});

test('on a low screen the start page scrolls and the contract buttons stay reachable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck').fill('Zeile\n'.repeat(30));
  const cancel = page
    .getByRole('navigation', { name: 'Rechtliches' })
    .getByRole('link', { name: 'Verträge hier kündigen' });
  await cancel.scrollIntoViewIfNeeded();
  await expect(cancel).toBeInViewport();
  // Not under the input or the tab bar: a tap reaches it.
  await cancel.click({ trial: true });
  // The input does not take the whole screen.
  const input = await chat
    .getByLabel('Nachricht an den KI-Assistenten von KaufCheck')
    .evaluate((element) => element.getBoundingClientRect().height);
  expect(input).toBeLessThanOrEqual(100);
});

test('with the browser storage blocked the chat still works, it is just not kept', async ({
  page,
}) => {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with `this` below
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'kaufcheck:chats') throw new DOMException('blocked', 'SecurityError');
      setItem.call(this, key, value);
    };
  });
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  await input.fill('Welche Schwachstellen hat der Golf?');
  await input.press('Enter');
  await expect(chat.locator('.chat-card').filter({ hasText: 'Modellwissen' })).toBeVisible();
  await expect(chat.getByRole('status')).not.toContainText('gelöscht');
  await expect(chat.getByText('Wo stehst du gerade?')).toHaveCount(0);
});

/** A large picture as a phone might take it, made in the page as a PNG. */
async function bigPicture(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000;
    canvas.height = 2000;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('no canvas');
    const gradient = context.createLinearGradient(0, 0, 3000, 2000);
    gradient.addColorStop(0, '#345');
    gradient.addColorStop(1, '#c84');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 3000, 2000);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('no picture');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    for (const byte of bytes) text += String.fromCharCode(byte);
    return btoa(text);
  });
  return Buffer.from(base64, 'base64');
}

test('a photo goes to the assistant after a note, made small, and counts as two messages', async ({
  page,
}) => {
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  const picture = await bigPicture(page);

  // Before the first photo: where it goes, and what to cover on a Fahrzeugschein.
  await chat.getByRole('button', { name: 'Foto anhängen' }).click();
  const note = chat.getByRole('group').filter({ hasText: 'Claude von Anthropic' });
  await expect(note).toContainText('Deck auf einem Fahrzeugschein Name und Anschrift ab.');
  await expect(note.getByRole('button', { name: 'Foto wählen' })).toBeFocused();
  const chooser = page.waitForEvent('filechooser');
  await note.getByRole('button', { name: 'Foto wählen' }).click();
  await (await chooser).setFiles({ name: 'schaden.png', mimeType: 'image/png', buffer: picture });
  await expect(note).toHaveCount(0);
  const chip = chat.locator('.chat__photo');
  await expect(chip.locator('img')).toBeVisible();
  // Now the question to it.
  await expect(input).toBeFocused();
  await expect(chat.getByText('Zählt wie 2 Nachrichten', { exact: true })).toBeVisible();
  await expectNoHorizontalScroll(page);

  // Sent without a question: a JPEG no larger than Claude works with, the mark in the text.
  const request = page.waitForRequest('/api/chat');
  await chat.getByRole('button', { name: 'Senden' }).click();
  const body = (await request).postDataJSON() as {
    messages: { content: string }[];
    photo: { mediaType: string; data: string };
  };
  expect(body.messages.at(-1)?.content).toBe('[Foto]');
  expect(body.photo.mediaType).toBe('image/jpeg');
  const size = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${data}`;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, body.photo.data);
  expect(size).toEqual([1568, 1045]);
  // Sent with the button: the focus is back in the input.
  await expect(input).toBeFocused();
  await expect(chat.getByRole('img', { name: 'Dein Foto' })).toBeVisible();
  await expect(
    chat.locator('.chat-message__text').getByText(/Foto erhalten: ein JPEG mit \d+ KB\./),
  ).toBeVisible();
  await expect(chip).toHaveCount(0);

  // On the device: the small copy and the mark, never the photo; it counted as two.
  const stored = JSON.parse(
    await page.evaluate(() => localStorage.getItem('kaufcheck:chats') ?? '{}'),
  ) as { usage: { used: number }; chats: { title: string; history: { content: string }[] }[] };
  expect(stored.usage.used).toBe(2);
  expect(stored.chats[0]?.title).toBe('Foto');
  expect(JSON.stringify(stored)).not.toContain(body.photo.data.slice(-200));

  // The note only once; a photo can be taken back, and goes with a question.
  let next = page.waitForEvent('filechooser');
  await chat.getByRole('button', { name: 'Foto anhängen' }).click();
  await (await next).setFiles({ name: 'schaden.png', mimeType: 'image/png', buffer: picture });
  await chat.getByRole('button', { name: 'Foto entfernen' }).click();
  await expect(chip).toHaveCount(0);
  await expect(chat.getByRole('button', { name: 'Foto anhängen' })).toBeFocused();
  next = page.waitForEvent('filechooser');
  await chat.getByRole('button', { name: 'Foto anhängen' }).click();
  await (await next).setFiles({ name: 'schaden.png', mimeType: 'image/png', buffer: picture });
  // Sending waits for the photo to be made.
  await expect(chip.locator('img')).toBeVisible();
  await input.fill('Ist das Rost?');
  const second = page.waitForRequest('/api/chat');
  await input.press('Enter');
  expect(((await second).postDataJSON() as typeof body).messages.at(-1)?.content).toBe(
    'Ist das Rost?\n\n[Foto]',
  );
  await expect(chat.getByRole('img', { name: 'Dein Foto' })).toHaveCount(2);
  await expect(chat.getByText('Ist das Rost?', { exact: true })).toBeVisible();
});

test('a file that is no picture, or a photo with one message left, is refused with a reason', async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Only for the first load.
    if (sessionStorage.getItem('e2e:set')) return;
    sessionStorage.setItem('e2e:set', '1');
    localStorage.setItem('kaufcheck:photo-note-seen', 'true');
    localStorage.setItem(
      'kaufcheck:chats',
      JSON.stringify({
        version: 2,
        chats: [],
        usage: { used: 14, limit: 15, resetsOn: '2999-01-01', plan: 'anonymous' },
      }),
    );
  });
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await chat.getByRole('button', { name: 'Foto anhängen' }).click();
  await expect(chat.getByRole('alert')).toHaveText(
    'Eine Nachricht mit Foto zählt wie 2 Nachrichten, heute hast du nur noch 1. Schick deine Frage ohne Foto – morgen geht es wieder mit Foto.',
  );

  await page.evaluate(() => localStorage.removeItem('kaufcheck:chats'));
  await page.reload();
  const chooser = page.waitForEvent('filechooser');
  await chat.getByRole('button', { name: 'Foto anhängen' }).click();
  await (
    await chooser
  ).setFiles({ name: 'kein-bild.png', mimeType: 'image/png', buffer: Buffer.from('kein Bild') });
  await expect(chat.getByRole('alert')).toHaveText(
    'Dieses Bild kann dein Browser nicht öffnen. Versuch es mit einem JPEG oder PNG.',
  );
  await expect(chat.getByRole('button', { name: 'Senden' })).toBeDisabled();
});

test('the pages a web search found are cited below the answer, and only web addresses are links', async ({
  page,
}) => {
  // What the model searches is the model's: the answer is stubbed here, the card is built
  // and tested in the API.
  const answer = 'Laut auto motor und sport sieht der Mazda MX-5 besonders sportlich aus.';
  const long = `Sportliche Gebrauchtwagen unter 10.000 Euro: ${'Kaufberatung'.repeat(6)}`;
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      contentType: 'application/x-ndjson',
      body: `${[
        { type: 'text', delta: answer },
        {
          type: 'card',
          card: {
            type: 'sources',
            sources: [
              { title: long, url: 'https://www.auto-motor-und-sport.de/sportlich/' },
              { title: 'ADAC Autotest', url: 'https://www.adac.de/autotest/' },
            ],
          },
        },
        {
          type: 'done',
          turn: { role: 'assistant', content: answer, context: 'Websuche, Quellen: …' },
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
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await chat
    .getByLabel('Nachricht an den KI-Assistenten von KaufCheck')
    .fill('Was sind sportlich aussehende Autos unter 10.000 €?');
  await chat.getByRole('button', { name: 'Senden' }).click();
  await expect(chat.getByText(answer, { exact: true })).toBeVisible();
  const card = chat.locator('article.chat-card').filter({ hasText: 'Quellen der Websuche' });
  const found = card.getByRole('link', { name: /^Sportliche Gebrauchtwagen unter 10\.000 Euro/ });
  await expect(found).toHaveAttribute('href', 'https://www.auto-motor-und-sport.de/sportlich/');
  await expect(found).toHaveAttribute('target', '_blank');
  await expect(found).toHaveAttribute('rel', 'noopener noreferrer nofollow');
  await expect(card.getByText('auto-motor-und-sport.de', { exact: true })).toBeVisible();
  await expect(card.getByRole('link', { name: /^ADAC Autotest/ })).toBeVisible();
  await expect(
    card.getByText('Von der KI im Internet gefunden; KaufCheck hat diese Seiten nicht geprüft.'),
  ).toBeVisible();
  // A long title wraps instead of pushing the page sideways.
  await expectNoHorizontalScroll(page);
  const results = await new AxeBuilder({ page })
    .include('.chat-message--assistant')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);

  // An address changed on the device is no link; with none left, the card is gone.
  for (const [from, to, left] of [
    ['https://www.adac.de/autotest/', 'javascript:alert(1)', 1],
    ['https://www.auto-motor-und-sport.de/sportlich/', 'data:text/html,x', 0],
  ] as const) {
    await page.evaluate(
      ([before, after]) => {
        const chats = localStorage.getItem('kaufcheck:chats') ?? '';
        localStorage.setItem(
          'kaufcheck:chats',
          chats.replace(`"url":"${before}"`, `"url":"${after}"`),
        );
      },
      [from, to],
    );
    await page.reload();
    await expect(chat.getByText(answer, { exact: true })).toBeVisible();
    await expect(card.getByRole('link')).toHaveCount(left);
    await expect(chat.locator('a[href^="javascript:"], a[href^="data:"]')).toHaveCount(0);
  }
  await expect(card).toHaveCount(0);

  // The privacy policy names the web search only while it is on.
  await page.goto('/datenschutz');
  await expect(page.getByText(/^Websuche:/)).toHaveCount(0);
  await page.route('**/api/config', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { features: { chat: Record<string, unknown> } };
    body.features.chat.webSearch = true;
    await route.fulfill({ response, json: body });
  });
  await page.reload();
  await expect(
    page.getByText(/Die Suche führt Anthropic \(Anthropic Ireland, Limited\) aus und nutzt dafür/),
  ).toBeVisible();
});
