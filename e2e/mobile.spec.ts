import { expect, test } from '@playwright/test';
import { ADVISOR_AVAILABLE, expectNoHorizontalScroll, MODEL_IDS } from './helpers';

test('pages fit the phone screen without horizontal scrolling', async ({ page }) => {
  for (const path of [
    '/',
    '/auto-finden?marke=vw&modell=vw-golf&preis_bis=15000&plz=79098',
    '/inserat-pruefen',
    '/inseratstext',
    '/pro',
    '/gebrauchtwagen-kaufen',
    '/meine-angebote',
    '/auto-berater',
    '/modelle',
    ...MODEL_IDS.slice(0, 1).map((id) => `/modelle/${id}`),
    ...(ADVISOR_AVAILABLE ? ['/auto-berater?budget=20000&nutzung=familie&personen=4'] : []),
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page);
  }

  await page.goto('/inserat-pruefen');
  await page.getByRole('button', { name: 'Fiktives Beispiel ansehen' }).click();
  await expect(page).toHaveURL(/\/analyse\//);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Fragen an den Verkäufer' }),
  ).toBeVisible();
  await expectNoHorizontalScroll(page);

  // Section chips jump to the section.
  await page
    .getByRole('navigation', { name: 'Abschnitte der Prüfung' })
    .getByRole('link', { name: 'Fragen' })
    .click();
  await expect(page).toHaveURL(/#fragen$/);
});

test('every page has the bar and menu of the start page, and the menu navigates', async ({
  page,
}) => {
  await page.goto('/auto-finden');
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  const menu = page.getByRole('dialog', { name: /Menü/ });
  await expect(menu).toBeVisible();
  await menu.getByText('Ratgeber').click();
  await menu.getByRole('link', { name: 'Gebrauchtwagen kaufen' }).click();
  await expect(page).toHaveURL(/\/gebrauchtwagen-kaufen$/);
  await expect(menu).toBeHidden();
  // The bar stays at the top while the page scrolls.
  await page.mouse.wheel(0, 1500);
  await expect(page.getByRole('button', { name: 'Menü öffnen' })).toBeInViewport();
});

test('a swipe right opens the menu, a swipe left closes it', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('dialog', { name: /Menü/ });
  await expect(page.getByRole('button', { name: 'Menü öffnen' })).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    points: { x: number; y: number }[],
  ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  /** Puts a finger down at `from` and moves it to `to`, without letting go. */
  const pull = async (from: number, to: number, y: number) => {
    await touch('touchStart', [{ x: from, y }]);
    for (let step = 1; step <= 10; step += 1)
      await touch('touchMove', [{ x: from + ((to - from) * step) / 10, y }]);
  };
  const swipe = async (from: number, to: number, y = 300) => {
    await pull(from, to, y);
    await touch('touchEnd', []);
  };
  const dialogState = () =>
    page.evaluate(() => {
      const dialog = document.querySelector<HTMLDialogElement>('dialog.drawer');
      return {
        visible: dialog ? getComputedStyle(dialog).display !== 'none' : false,
        modal: dialog?.matches(':modal') ?? false,
        x: dialog?.getBoundingClientRect().x ?? 0,
        focus: document.activeElement?.tagName ?? '',
      };
    });

  // While pulled, the menu follows the finger, seen but not yet a dialog over the page: the
  // focus (and the keyboard) stay in the input. A short pull slides back.
  await page.getByLabel('Nachricht an den KI-Assistenten von KaufCheck').focus();
  await pull(60, 100, 300);
  await expect.poll(dialogState).toMatchObject({ visible: true, modal: false, focus: 'TEXTAREA' });
  expect((await dialogState()).x).toBeLessThan(0);
  await touch('touchEnd', []);
  await expect(menu).toBeHidden();
  expect((await dialogState()).focus).toBe('TEXTAREA');
  // A second finger, or the system taking the touch over, lets it slide back, too.
  await pull(60, 250, 300);
  await touch('touchStart', [
    { x: 250, y: 300 },
    { x: 200, y: 500 },
  ]);
  await touch('touchEnd', []);
  await expect(menu).toBeHidden();
  await pull(60, 250, 300);
  await touch('touchCancel', []);
  await expect(menu).toBeHidden();

  await swipe(60, 320);
  await expect(menu).toBeVisible();
  await expect.poll(async () => (await menu.boundingBox())?.x).toBe(0);
  // Let go, it is a dialog over the page like after a tap on the button.
  expect((await dialogState()).modal).toBe(true);
  await expect(page.getByRole('button', { name: 'Menü öffnen' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await swipe(300, 40);
  await expect(menu).toBeHidden();
  // The button opens it as before, also after a swipe.
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  await expect.poll(async () => (await menu.boundingBox())?.x).toBe(0);
  await page.keyboard.press('Escape');

  // On another page, too, but not from a form field: there the finger chooses a value.
  await page.goto('/auto-finden');
  await expect(page.getByRole('button', { name: 'Menü öffnen' })).toBeVisible();
  // A swipe the menu leaves alone can make Chrome itself go back a page (its swipe back,
  // which the home page switches off): that is the browser's, not the menu's.
  await page.addStyleTag({ content: 'html { overscroll-behavior-x: none; }' });
  const field = await page.getByLabel('Marke').boundingBox();
  await swipe((field?.x ?? 0) + 10, 320, (field?.y ?? 0) + 10);
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/\/auto-finden$/);
  await swipe(60, 320, 250);
  await expect(menu).toBeVisible();
});

test('Escape closes the menu and returns focus to its button', async ({ page }) => {
  await page.goto('/auto-finden');
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  const menu = page.getByRole('dialog', { name: /Menü/ });
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menü öffnen' })).toBeFocused();
});

test('the start page menu opens from the left with the functions and the chats', async ({
  page,
}) => {
  await page.goto('/');
  // The page itself does not scroll or bounce, and its edges are as white as the page.
  expect(
    await page.evaluate(() => {
      const root = document.documentElement;
      return {
        fits: root.scrollHeight <= window.innerHeight,
        overscroll: getComputedStyle(root).overscrollBehaviorY,
        edge: getComputedStyle(root).backgroundColor,
      };
    }),
  ).toEqual({ fits: true, overscroll: 'none', edge: 'rgb(255, 255, 255)' });
  const button = page.getByRole('button', { name: 'Menü öffnen' });
  await button.click();
  const menu = page.getByRole('dialog', { name: /Menü/ });
  await expect(menu).toBeVisible();
  // It slides in from the left edge, from the top: white under the status bar, too.
  await expect.poll(async () => (await menu.boundingBox())?.x).toBe(0);
  expect((await menu.boundingBox())?.y).toBe(0);
  expect(
    await menu.evaluate((dialog) => getComputedStyle(dialog, '::backdrop').backgroundImage),
  ).toContain('rgb(255, 255, 255)');
  await expect(menu.getByRole('heading', { name: 'Chats' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await menu.getByText('Ratgeber').click();
  await menu.getByRole('link', { name: 'Auto ummelden' }).click();
  await expect(page).toHaveURL(/\/auto-ummelden$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Auto ummelden');
});

test('the tab bar at the bottom leads to the four main places, the rest is in the menu', async ({
  page,
}) => {
  await page.goto('/inserat-pruefen');
  const tabs = page.getByRole('navigation', { name: 'Hauptbereiche' });
  await expect(tabs.getByRole('link')).toHaveText(['Chat', 'Finden', 'Prüfen', 'Gespeichert']);
  await expect(tabs.getByRole('link', { name: 'Prüfen' })).toHaveAttribute('aria-current', 'page');
  // Floating at the bottom of the screen.
  const viewport = page.viewportSize();
  const bar = await tabs.boundingBox();
  expect(bar && viewport && viewport.height - (bar.y + bar.height)).toBeLessThanOrEqual(24);

  // A check belongs to „Prüfen“; the tab leads back to its start.
  await page.getByRole('button', { name: 'Fiktives Beispiel ansehen' }).click();
  await expect(page).toHaveURL(/\/analyse\//);
  await expect(tabs.getByRole('link', { name: 'Prüfen' })).toHaveAttribute('aria-current', 'true');
  await tabs.getByRole('link', { name: 'Prüfen' }).tap();
  await expect(page).toHaveURL(/\/inserat-pruefen$/);

  // A tap opens a place, once (one new history entry); on it again, back to the top.
  const entries = await page.evaluate(() => history.length);
  await tabs.getByRole('link', { name: 'Finden' }).tap();
  await expect(page).toHaveURL(/\/auto-finden$/);
  await expect(tabs.getByRole('link', { name: 'Finden' })).toHaveAttribute('aria-current', 'page');
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);
  // The page ends above the bar: the end of the footer is not under it.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect
    .poll(() =>
      page.evaluate(() => {
        const end = document.querySelector('.footer__legal')?.getBoundingClientRect().bottom ?? 0;
        const top = document.querySelector('.tab-bar')?.getBoundingClientRect().top ?? 0;
        return end <= top;
      }),
    )
    .toBe(true);
  await tabs.getByRole('link', { name: 'Finden' }).tap();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  // The finger slides the lens along the bar and opens the tab where it is lifted.
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: { x: number; y: number }[],
  ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const from = await tabs.getByRole('link', { name: 'Chat' }).boundingBox();
  const to = await tabs.getByRole('link', { name: 'Gespeichert' }).boundingBox();
  if (!from || !to) throw new Error('tabs not laid out');
  const y = from.y + from.height / 2;
  await touch('touchStart', [{ x: from.x + from.width / 2, y }]);
  await expect(page.locator('.tab-bar__lens')).toHaveClass(/is-pressed/);
  for (let step = 1; step <= 8; step += 1)
    await touch('touchMove', [{ x: from.x + from.width / 2 + ((to.x - from.x) * step) / 8, y }]);
  await touch('touchEnd', []);
  await expect(page).toHaveURL(/\/meine-angebote$/);
  await expect(page.locator('.tab-bar__lens')).not.toHaveClass(/is-pressed/);
  await expect(tabs.getByRole('link', { name: 'Gespeichert' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  // A finger moved up from the bar scrolls or lets go: no tab opens.
  await touch('touchStart', [{ x: from.x + from.width / 2, y }]);
  for (let step = 1; step <= 8; step += 1)
    await touch('touchMove', [{ x: from.x + from.width / 2, y: y - step * 35 }]);
  await touch('touchEnd', []);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/meine-angebote$/);
  await expect(page.locator('.tab-bar__lens')).not.toHaveClass(/is-pressed/);
  // From the keyboard, as any link.
  await tabs.getByRole('link', { name: 'Prüfen' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/inserat-pruefen$/);

  // In the menu only what is not in the bar.
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  const menu = page.getByRole('dialog', { name: /Menü/ });
  await expect(menu.getByRole('link', { name: 'Mein Auto' })).toBeVisible();
  for (const name of ['Chat', 'Auto finden', 'Inserat prüfen', 'Meine Angebote'])
    await expect(menu.getByRole('link', { name, exact: true })).toBeHidden();
  await page.keyboard.press('Escape');

  // Under the on-screen keyboard the bar goes, as in an app; a focus alone keeps it.
  await tabs.getByRole('link', { name: 'Chat' }).tap();
  await expect(page).toHaveURL(/\/$/);
  const input = page.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  await input.focus();
  await expect(tabs).toBeVisible();
  await page.evaluate(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    Object.defineProperty(viewport, 'height', { configurable: true, get: () => 300 });
    viewport.dispatchEvent(new Event('resize'));
  });
  await expect(tabs).toBeHidden();
  await input.blur();
  await expect(tabs).toBeVisible();
});

test('on a low phone the guided start stays in view above the tab bar; below 320 px the menu has all places', async ({
  page,
}) => {
  // As Safari with its toolbars on an iPhone SE: the welcome and its question show first.
  await page.setViewportSize({ width: 375, height: 548 });
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await expect(chat.getByText('Entwicklungsmodus: feste Regeln statt KI.')).toBeVisible();
  await expect(chat.locator('.chat__welcome-title')).toBeInViewport();
  const welcome = await chat.locator('.chat__welcome-title').boundingBox();
  const area = await chat.locator('.chat__log').boundingBox();
  expect(welcome && area && welcome.y).toBeGreaterThanOrEqual(area?.y ?? 0);

  // As Safari with its toolbar on a 6.1-inch iPhone.
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  await chat.getByRole('button', { name: 'Ich weiß noch nicht, was ich will' }).click();
  await expect(chat.getByText('Wie viel möchtest du höchstens ausgeben?')).toBeFocused();
  // The way back and the question are not cut off at the top.
  await expect(chat.getByRole('button', { name: 'Zurück' })).toBeInViewport();
  const top = await chat.locator('.chat__guide-bar').boundingBox();
  const log = await chat.locator('.chat__log').boundingBox();
  expect(top && log && top.y).toBeGreaterThanOrEqual(log?.y ?? 0);

  // At 320 px the input fits the screen, also once a message is sent.
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck').fill('Hallo');
  await chat.getByRole('button', { name: 'Senden' }).click();
  await expect(chat.locator('.chat-message--assistant').last()).toBeVisible();
  expect(
    await page.evaluate(() => ({
      send: (document.querySelector('.chat__send')?.getBoundingClientRect().right ?? 0) <= 320,
      shifted: document.querySelector('.home__main')?.scrollLeft ?? -1,
    })),
  ).toEqual({ send: true, shifted: 0 });

  // Zoomed in far, no bar: the menu shows every place again.
  await page.setViewportSize({ width: 280, height: 600 });
  await expect(page.getByRole('navigation', { name: 'Hauptbereiche' })).toBeHidden();
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  const menu = page.getByRole('dialog', { name: /Menü/ });
  for (const name of ['Chat', 'Auto finden', 'Inserat prüfen', 'Meine Angebote'])
    await expect(menu.getByRole('link', { name, exact: true })).toBeVisible();
});

test('on a small phone a finished answer ends in view above the input and the tab bar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 548 });
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  await input.fill('Such mir einen Golf');
  // On the phone Enter is a new line; the button sends.
  await chat.getByRole('button', { name: 'Senden' }).click();
  // What comes with the end of the answer is scrolled to as well.
  const jumps = chat.getByRole('group', { name: 'Selbst weitermachen' });
  await expect(jumps).toBeInViewport({ ratio: 1 });
  // The input and the tab bar float over the conversation: it goes on behind them …
  const composer = await chat.locator('.chat__composer').boundingBox();
  const log = await chat.locator('.chat__log').boundingBox();
  expect(log && composer && log.y + log.height).toBeGreaterThan(
    (composer?.y ?? 0) + (composer?.height ?? 0),
  );
  // … and its end stops above them.
  await expect
    .poll(async () => {
      const end = await jumps.boundingBox();
      return end && composer && end.y + end.height <= composer.y;
    })
    .toBe(true);

  // Also when the answer fails: its error line and the ways on come into view.
  await page.route('**/api/chat', (route) => route.abort());
  await input.fill('Und einen Polo?');
  await chat.getByRole('button', { name: 'Senden' }).click();
  await expect(chat.getByRole('alert')).toBeVisible();
  await expect(jumps.last()).toBeInViewport({ ratio: 1 });
});

test('the Chat tab in an open chat goes to its end, and at the end starts a new chat', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 548 });
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  const jumps = chat.getByRole('group', { name: 'Selbst weitermachen' });
  for (const [index, message] of [
    'Such mir einen Golf',
    'Welche Schwachstellen hat der Golf?',
  ].entries()) {
    await input.fill(message);
    await chat.getByRole('button', { name: 'Senden' }).click();
    await expect(jumps).toHaveCount(index + 1);
  }
  const log = chat.locator('.chat__log');
  const left = () =>
    log.evaluate((element) => element.scrollHeight - element.scrollTop - element.clientHeight);
  const tab = page
    .getByRole('navigation', { name: 'Hauptbereiche' })
    .getByRole('link', { name: 'Chat' });

  // Scrolled up to read: the tab brings the end of the conversation, the chat stays.
  await log.evaluate((element) => (element.scrollTop = 0));
  expect(await left()).toBeGreaterThan(100);
  await tab.tap();
  await expect.poll(left).toBeLessThanOrEqual(24);
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toBeVisible();

  // A message being typed is not lost: at the end, the tab leaves the chat as it is.
  await input.fill('Und ein Polo?');
  await tab.tap();
  await expect(input).toHaveValue('Und ein Polo?');
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toBeVisible();
  // The links to go on come while the answer streams; only a finished answer starts a new chat.
  // With a message typed, „Senden“ is enabled once it is finished.
  await expect(chat.getByRole('button', { name: 'Senden' })).toBeEnabled();
  await input.fill('');

  // At the end: a new chat; the last one is kept in the menu.
  await tab.tap();
  await expect(chat.getByText('Wo stehst du gerade?')).toBeVisible();
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button', { name: 'Menü öffnen' }).click();
  const chats = page.getByRole('dialog', { name: /Menü/ }).getByRole('region', { name: 'Chats' });
  await expect(
    chats.getByRole('button', { name: 'Such mir einen Golf', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  // An empty chat stays as it is, the welcome in view.
  await tab.tap();
  await expect(chat.locator('.chat__welcome-title')).toBeInViewport();

  // A temporary chat is not kept anywhere: the tab leaves it as it is.
  await page.getByRole('button', { name: 'Temporärer Chat' }).click();
  await input.fill('Such mir einen Golf');
  await chat.getByRole('button', { name: 'Senden' }).click();
  await expect(jumps).toHaveCount(1);
  await tab.tap();
  await page.waitForTimeout(500);
  await expect(chat.locator('.chat__temporary')).toBeVisible();
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Neuer Chat' }).click();

  // While an answer is coming in, the tab does not throw it away.
  await page.route('**/api/chat', () => {
    // No answer yet: the message stays on its way.
  });
  await input.fill('Such mir einen Polo');
  await chat.getByRole('button', { name: 'Senden' }).click();
  await expect(chat.getByText('Such mir einen Polo', { exact: true })).toBeVisible();
  await tab.tap();
  await page.waitForTimeout(500);
  await expect(chat.getByText('Such mir einen Polo', { exact: true })).toBeVisible();
});

test('on a phone held sideways the Chat tab goes to the end of the page, then to a new chat', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  await chat
    .getByLabel('Nachricht an den KI-Assistenten von KaufCheck')
    .fill('Such mir einen Golf');
  await chat.getByRole('button', { name: 'Senden' }).click();
  await expect(chat.getByRole('group', { name: 'Selbst weitermachen' })).toBeVisible();
  const tab = page
    .getByRole('navigation', { name: 'Hauptbereiche' })
    .getByRole('link', { name: 'Chat' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await tab.tap();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollHeight - window.scrollY - window.innerHeight,
      ),
    )
    .toBeLessThanOrEqual(24);
  // At the end of the conversation the menu, with the legal links, is still at hand.
  await expect(page.getByRole('button', { name: 'Menü öffnen' })).toBeInViewport();
  await tab.tap();
  // The new chat from its top: the welcome and its question in view.
  await expect(chat.getByText('Such mir einen Golf', { exact: true })).toHaveCount(0);
  await expect(chat.locator('.chat__welcome-title')).toBeInViewport();
});

test('on a phone the photo button keeps the focus, and at 320 px the input keeps a line', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => localStorage.setItem('kaufcheck:photo-note-seen', 'true'));
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'KI-Assistent von KaufCheck' });
  const input = chat.getByLabel('Nachricht an den KI-Assistenten von KaufCheck');
  const button = chat.getByRole('button', { name: 'Foto anhängen' });
  // The assistant is ready (in the prerendered page the button is disabled).
  await expect(button).toBeEnabled();
  // Photo, microphone and send beside it: the placeholder still fits on one line.
  expect((await input.boundingBox())?.height).toBeLessThan(50);
  const chooser = page.waitForEvent('filechooser');
  await button.focus();
  await button.click();
  // A white pixel, as a PNG.
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
    'base64',
  );
  await (await chooser).setFiles({ name: 'foto.png', mimeType: 'image/png', buffer: pixel });
  await expect(chat.locator('.chat__photo img')).toBeVisible();
  // No keyboard pops up unasked; the focus is where it was.
  await expect(chat.getByRole('button', { name: 'Anderes Foto wählen' })).toBeFocused();
  await expectNoHorizontalScroll(page);
});
