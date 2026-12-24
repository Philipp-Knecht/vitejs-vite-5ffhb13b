import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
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

test('each side fills in its part of the contract, and either makes the PDF for free', async ({
  page,
  browser,
}) => {
  await registerFromStart(page);
  const link = await startSale(page, 'VW Golf 7');
  const contract = page.getByRole('region', { name: 'Kaufvertrag' });
  await expect(contract.getByText('Noch nichts gespeichert')).toBeVisible();

  // The seller's part: their details, the car, its condition, the terms.
  await contract.getByLabel('Name, Vorname').fill('Erika Musterfrau');
  await contract.getByLabel('PLZ, Ort').fill('12345 Musterstadt');
  await expect(contract.getByLabel('Telefon (freiwillig)')).toBeVisible();
  // Birth date and ID number are not saved: they are typed in for the PDF only.
  await expect(contract.locator('form').getByLabel(/Geburtsdatum|Ausweis/)).toHaveCount(0);
  await contract.getByLabel('Hersteller').fill('VW');
  await contract.getByLabel('Modell').fill('Golf');
  await contract
    .getByRole('group', { name: /während der Besitzzeit des Verkäufers einen Unfall/ })
    .getByLabel('Nein', { exact: true })
    .check();
  await contract.getByLabel('Kaufpreis in Euro').fill('8.500 €');
  await contract.getByRole('button', { name: 'Speichern' }).click();
  await expect(contract.getByText(/Bitte gib den Preis in ganzen Euro an/)).toBeVisible();
  await expect(contract.getByLabel('Kaufpreis in Euro')).toBeFocused();
  await contract.getByLabel('Kaufpreis in Euro').fill('8500');
  await contract.getByLabel('Bar bei der Übergabe').check();
  await contract.getByRole('button', { name: 'Speichern' }).click();
  await expect(
    page.getByText('Gespeichert – die andere Seite sieht es, sobald sie dabei ist.'),
  ).toBeVisible();
  await expect(contract.getByRole('status').getByText(/^Gespeichert am /)).toBeVisible();
  await expectAccessible(page);

  // What is not saved yet does not go into the PDF, and the dialog says so.
  await contract.getByLabel('Tachostand in km').fill('123000');
  await expect(contract.getByText('Noch nicht gespeichert')).toBeVisible();
  await contract.getByRole('button', { name: 'Vertrag als PDF' }).click();
  await expect(page.getByRole('dialog').getByText(/noch nicht gespeichert sind/)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Abbrechen' }).click();
  await contract.getByRole('button', { name: 'Speichern' }).click();
  await expect(contract.getByRole('status').getByText(/^Gespeichert am /)).toBeVisible();

  // The buyer sees the seller's part and the terms as the seller's proposal.
  const buyerContext = await browser.newContext();
  const buyer = await buyerContext.newPage();
  await buyer.goto(link);
  await buyer.getByRole('button', { name: 'Einladung annehmen' }).click();
  await expect(buyer).toHaveURL(SALE_URL);
  const buyerContract = buyer.getByRole('region', { name: 'Kaufvertrag' });
  await expect(buyerContract.getByText('Erika Musterfrau')).toBeVisible();
  await expect(buyerContract.getByText('VW Golf')).toBeVisible();
  await expect(
    buyerContract.getByRole('heading', { name: 'Vorschlag des Verkäufers für die Bedingungen' }),
  ).toBeVisible();
  await expect(buyerContract.getByText('8.500\u00A0€')).toBeVisible();
  await expect(buyerContract.getByText('123.000 km')).toBeVisible();
  // Questions the seller left open are shown as such, not left out.
  await expect(
    buyerContract.getByText('offen – kreuzt ihr vor der Unterschrift auf dem Papier an'),
  ).toHaveCount(5);
  await expect(buyerContract.getByText(/^Zuletzt geändert am /)).toBeVisible();
  // The buyer only fills in their own details.
  await expect(buyerContract.getByLabel('Kaufpreis in Euro')).toHaveCount(0);
  await buyerContract.getByLabel('Name, Vorname').fill('Max Mustermann');
  await buyerContract.getByRole('button', { name: 'Speichern' }).click();
  await expect(buyerContract.getByRole('status').getByText(/^Gespeichert am /)).toBeVisible();
  await expectAccessible(buyer);

  // The PDF: the ID number is typed in for it only, and kept nowhere.
  await buyerContract.getByRole('button', { name: 'Vertrag als PDF' }).click();
  const dialog = buyer.getByRole('dialog', { name: 'Vertrag als PDF' });
  await dialog.getByLabel('Deine Ausweis- oder Passnummer').fill('L01X00T47');
  const downloading = buyer.waitForEvent('download');
  await dialog.getByRole('button', { name: 'PDF erstellen' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^kaufvertrag-vw-golf-\d{4}-\d{2}-\d{2}\.pdf$/);
  expect(
    readFileSync(await download.path())
      .subarray(0, 5)
      .toString(),
  ).toBe('%PDF-');
  await expect(dialog).toBeHidden();
  const kept = await buyer.evaluate(() =>
    JSON.stringify({ ...window.localStorage, ...window.sessionStorage }),
  );
  expect(kept).not.toContain('L01X00T47');
  await buyerContract.getByRole('button', { name: 'Vertrag als PDF' }).click();
  await expect(dialog.getByLabel('Deine Ausweis- oder Passnummer')).toHaveValue('');
  await dialog.getByRole('button', { name: 'Abbrechen' }).click();

  // The seller's open page shows the buyer's details when it is looked at again.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(contract.getByText('Max Mustermann')).toBeVisible();
  await buyerContext.close();
});

test('the buyer picks questions from the list, and the seller answers them', async ({
  page,
  browser,
}) => {
  await registerFromStart(page);
  const link = await startSale(page, 'Skoda Octavia');
  const sellerQuestions = page.getByRole('region', { name: 'Fragen zum Auto' });
  await expect(
    sellerQuestions.getByText('Sobald der Käufer dabei ist, kann er hier Fragen auswählen.'),
  ).toBeVisible();

  const buyerContext = await browser.newContext();
  const buyer = await buyerContext.newPage();
  await buyer.goto(link);
  await buyer.getByRole('button', { name: 'Einladung annehmen' }).click();
  await expect(buyer).toHaveURL(SALE_URL);
  const questions = buyer.getByRole('region', { name: 'Fragen zum Auto' });
  // A fixed list: no free text to send.
  await expect(questions.getByRole('textbox')).toHaveCount(0);
  await questions.getByLabel(/Leuchtet zurzeit eine Warnleuchte/).check();
  await questions.getByLabel(/Ist eine Probefahrt möglich/).check();
  await expect(questions.getByText('Noch nicht gespeichert')).toBeVisible();
  await questions.getByRole('button', { name: 'Fragen speichern' }).click();
  await expect(
    buyer.getByText('Gespeichert – der Verkäufer sieht deine Fragen jetzt.'),
  ).toBeVisible();
  await expect(questions.getByRole('heading', { name: 'Antworten des Verkäufers' })).toBeVisible();
  await expect(questions.getByText('Noch keine Antwort.')).toHaveCount(2);
  await expectAccessible(buyer);

  // The seller sees the questions when the page is looked at again, and answers them.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  const warning = sellerQuestions.getByRole('group', { name: /Warnleuchte im Cockpit/ });
  await expect(warning).toBeVisible();
  await expect(sellerQuestions.getByRole('group')).toHaveCount(2);
  // Into the contract only with a tick, after an answer, and not for the way to the sale.
  const intoContract = sellerQuestions.getByLabel(
    /In den Kaufvertrag übernehmen, Frage: Warnleuchten/,
  );
  await expect(intoContract).toBeDisabled();
  await expect(
    sellerQuestions.getByLabel(/In den Kaufvertrag übernehmen, Frage: Probefahrt/),
  ).toHaveCount(0);
  await warning.getByLabel('Nein', { exact: true }).check();
  await intoContract.check();
  await sellerQuestions
    .getByRole('group', { name: /Probefahrt/ })
    .getByLabel('Ja', { exact: true })
    .check();
  await sellerQuestions
    .getByLabel('Anmerkung (freiwillig), Frage: Probefahrt')
    .fill('  Gern am Wochenende,   bitte Führerschein mitbringen.  ');
  await sellerQuestions.getByRole('button', { name: 'Antworten speichern' }).click();
  await expect(
    page.getByText('Gespeichert – der Käufer sieht deine Antworten jetzt.'),
  ).toBeVisible();
  // As stored: without spare spaces.
  await expect(sellerQuestions.getByLabel('Anmerkung (freiwillig), Frage: Probefahrt')).toHaveValue(
    'Gern am Wochenende, bitte Führerschein mitbringen.',
  );
  await expect(sellerQuestions.getByRole('status').getByText(/^Gespeichert am /)).toBeVisible();
  await expectAccessible(page);

  // The buyer reads the answers.
  await buyer.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  const answers = questions.getByRole('list');
  await expect(
    answers.getByText('Gern am Wochenende, bitte Führerschein mitbringen.'),
  ).toBeVisible();
  await expect(answers.getByText('Nein', { exact: true })).toBeVisible();
  await expect(answers.getByText('Ja', { exact: true })).toBeVisible();
  await expect(questions.getByText('Noch keine Antwort.')).toHaveCount(0);
  // The buyer sees which answer the seller takes into the contract.
  await expect(answers.getByText(/Kommt in den Kaufvertrag/)).toHaveCount(1);
  await expect(
    answers
      .getByRole('listitem')
      .filter({ hasText: 'Warnleuchte' })
      .getByText(/Kommt in den Kaufvertrag/),
  ).toBeVisible();
  // Taking the question back leaves the answer in the contract: only the seller takes it out.
  await questions.locator('summary', { hasText: 'Fragen ändern' }).click();
  await questions.getByLabel(/Leuchtet zurzeit eine Warnleuchte/).uncheck();
  await questions.getByRole('button', { name: 'Fragen speichern' }).click();
  await expect(answers.getByText(/Diese Frage hast du nicht ausgewählt/)).toBeVisible();
  await expect(answers.getByText(/Kommt in den Kaufvertrag/)).toHaveCount(1);
  await buyerContext.close();

  // The seller still sees it, and takes it out; until that is saved, the PDF dialog says so.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(
    sellerQuestions.getByText(/Der Käufer hat diese Frage nicht ausgewählt/),
  ).toBeVisible();
  await expect(intoContract).toBeChecked();
  await intoContract.uncheck();
  await page
    .getByRole('region', { name: 'Kaufvertrag' })
    .getByRole('button', { name: 'Vertrag als PDF' })
    .click();
  await expect(page.getByRole('dialog').getByText(/noch nicht gespeichert sind/)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Abbrechen' }).click();
  await sellerQuestions.getByRole('button', { name: 'Antworten speichern' }).click();
  await expect(warning).toHaveCount(0);
  await expect(sellerQuestions.getByRole('group')).toHaveCount(1);

  // The seller removes the buyer: the answers written for them go too, also from the open form.
  await page.getByRole('button', { name: 'Käufer entfernen' }).click();
  await expect(
    page.getByRole('dialog').getByText(/seine Fragen und deine Antworten darauf werden gelöscht/),
  ).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Käufer entfernen' }).click();
  await expect(
    sellerQuestions.getByText('Sobald der Käufer dabei ist, kann er hier Fragen auswählen.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Link erstellen' }).click();
  const next = await page.getByLabel('Einladungslink').inputValue();
  const nextContext = await browser.newContext();
  const nextBuyer = await nextContext.newPage();
  await nextBuyer.goto(next);
  await nextBuyer.getByRole('button', { name: 'Einladung annehmen' }).click();
  const nextQuestions = nextBuyer.getByRole('region', { name: 'Fragen zum Auto' });
  await nextQuestions.getByLabel(/Ist eine Probefahrt möglich/).check();
  await nextQuestions.getByRole('button', { name: 'Fragen speichern' }).click();
  await expect(nextQuestions.getByText('Noch keine Antwort.')).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(sellerQuestions.getByLabel('Anmerkung (freiwillig), Frage: Probefahrt')).toHaveValue(
    '',
  );
  await expect(
    sellerQuestions.getByRole('group', { name: /Probefahrt/ }).getByLabel('Ja', { exact: true }),
  ).not.toBeChecked();
  await nextContext.close();
});

test('the payment guide follows the contract, and a message is checked without leaving the browser', async ({
  page,
}) => {
  await registerFromStart(page);
  await startSale(page, 'Opel Corsa');
  const payment = page.getByRole('region', { name: 'Bezahlung' });
  await expect(payment.getByText(/KaufCheck nimmt bei einem Kauf nie Geld an/)).toBeVisible();
  // Nothing proposed yet: both ways.
  await expect(payment.getByRole('heading', { name: 'Bar' })).toBeVisible();
  await expect(payment.getByRole('heading', { name: 'Per Überweisung' })).toBeVisible();

  const contract = page.getByRole('region', { name: 'Kaufvertrag' });
  await contract.getByLabel('Bar bei der Übergabe').check();
  await contract.getByRole('button', { name: 'Speichern' }).click();
  await expect(
    payment.getByText('Der Verkäufer schlägt im Kaufvertrag vor: bar bei der Übergabe.'),
  ).toBeVisible();
  await expect(payment.getByRole('heading', { name: 'Per Überweisung' })).toHaveCount(0);

  // The message stays in the browser: no request carries it.
  const sent: string[] = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  const check = page.getByRole('form', { name: 'Nachricht prüfen' });
  await check.getByRole('button', { name: 'Prüfen' }).click();
  await expect(check.getByText('Füg zuerst eine Nachricht ein.')).toBeVisible();
  await check
    .getByLabel('Nachricht')
    .fill(
      'Hallo Zebrafink, ich habe über Sicher bezahlen gezahlt. Scann den QR-Code und gib die Kartendaten ein, dann bekommst du das Geld.',
    );
  await check.getByRole('button', { name: 'Prüfen' }).click();
  await expect(check.getByText('3 Punkte, auf die du achten solltest:')).toBeVisible();
  for (const title of [
    'Link zum Bezahlen oder zum Empfang von Geld',
    'QR-Code in der Nachricht',
    'Karten- oder Zugangsdaten',
  ])
    await expect(check.getByRole('heading', { name: title })).toBeVisible();
  await expect(
    check.getByRole('link', { name: /Verbraucherzentrale: Betrug mit Kleinanzeigen/ }).first(),
  ).toHaveAttribute('href', /verbraucherzentrale\.de/);
  await expectAccessible(page);

  await check.getByLabel('Nachricht').fill('Passt Samstag um 10 Uhr? Ich bringe das Geld bar mit.');
  await check.getByRole('button', { name: 'Prüfen' }).click();
  await expect(check.getByText('Keine bekannte Masche gefunden')).toBeVisible();
  await check.getByRole('button', { name: 'Leeren' }).click();
  await expect(check.getByLabel('Nachricht')).toBeFocused();
  await expect(check.getByLabel('Nachricht')).toHaveValue('');
  expect(sent.filter((line) => line.includes('Zebrafink') || line.includes('Samstag'))).toEqual([]);
});

test('the seller enters the handover, the buyer confirms it, and the sale is completed', async ({
  page,
  browser,
}) => {
  await registerFromStart(page);
  const link = await startSale(page, 'Seat Leon');
  const handover = page.getByRole('region', { name: 'Übergabe', exact: true });
  await expect(
    handover.getByText('Sobald der Käufer dabei ist, tragt ihr hier die Übergabe ein.'),
  ).toBeVisible();
  // The keys from the contract are the start.
  const contract = page.getByRole('region', { name: 'Kaufvertrag' });
  await contract.getByLabel('Zahl der Schlüssel').fill('2');
  await contract.getByRole('button', { name: 'Speichern' }).click();
  await expect(contract.getByRole('status').getByText(/^Gespeichert am /)).toBeVisible();

  const buyerContext = await browser.newContext();
  const buyer = await buyerContext.newPage();
  await buyer.goto(link);
  await buyer.getByRole('button', { name: 'Einladung annehmen' }).click();
  await expect(buyer).toHaveURL(SALE_URL);
  const buyerHandover = buyer.getByRole('region', { name: 'Übergabe', exact: true });
  await expect(
    buyerHandover.getByText(/Sobald der Verkäufer die Übergabe eingetragen hat/),
  ).toBeVisible();

  // The seller enters it once the price is paid in full.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(handover.getByLabel('Zahl der übergebenen Schlüssel')).toHaveValue('2');
  await expect(handover.getByLabel(/Teil II \(Fahrzeugbrief\)/)).not.toBeChecked();
  await handover.getByLabel('Tachostand bei der Übergabe in km').fill('84.500');
  await handover.getByLabel(/Teil I \(Fahrzeugschein\)/).check();
  await expect(
    handover.getByText(/Den Fahrzeugbrief \(Teil II\) braucht der Käufer/),
  ).toBeVisible();
  const paid = handover.getByLabel('Ich habe den Kaufpreis vollständig erhalten.');
  await handover.getByRole('button', { name: 'Übergabe bestätigen' }).click();
  await expect(
    handover.getByText(
      'Bestätige die Übergabe erst, wenn du den Kaufpreis vollständig erhalten hast.',
    ),
  ).toBeVisible();
  await expect(paid).toBeFocused();
  await paid.check();
  await handover.getByRole('button', { name: 'Übergabe bestätigen' }).click();
  await expect(
    page.getByText('Übergabe bestätigt – jetzt bestätigt der Käufer den Empfang.'),
  ).toBeVisible();
  await expect(handover.getByRole('status').getByText(/^Bestätigt am /)).toBeVisible();
  await expectAccessible(page);

  // The buyer sees it, and that the registration certificate part II is missing.
  await buyer.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(buyerHandover.getByText('84.500 km')).toBeVisible();
  await expect(buyerHandover.getByText('Der Fahrzeugbrief fehlt in der Liste')).toBeVisible();

  // The seller takes it back, e.g. when the money is not there after all, and enters it again.
  await handover.getByRole('button', { name: 'Bestätigung zurücknehmen' }).click();
  await expect(page.getByText(/^Bestätigung zurückgenommen/)).toBeVisible();
  await expect(paid).not.toBeChecked();
  await expect(handover.getByLabel('Tachostand bei der Übergabe in km')).toHaveValue('84500');
  await buyer.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(
    buyerHandover.getByText(/Sobald der Verkäufer die Übergabe eingetragen hat/),
  ).toBeVisible();
  await handover.getByLabel(/Teil II \(Fahrzeugbrief\)/).check();
  await paid.check();
  await handover.getByRole('button', { name: 'Übergabe bestätigen' }).click();
  await expect(handover.getByRole('status').getByText(/^Bestätigt am /)).toBeVisible();

  // The buyer reads it and confirms receiving it all.
  await buyer.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(buyerHandover.getByText(/Teil II \(Fahrzeugbrief\)/)).toBeVisible();
  await expect(buyerHandover.getByText('Der Fahrzeugbrief fehlt in der Liste')).toHaveCount(0);
  const confirm = buyerHandover.getByRole('button', { name: 'Empfang bestätigen' });
  await confirm.click();
  await expect(
    buyerHandover.getByText(
      'Bestätige erst, wenn du Auto, Schlüssel und Unterlagen erhalten hast.',
    ),
  ).toBeVisible();
  await expectAccessible(buyer);

  // Only for what the buyer saw: the seller changed it meanwhile.
  await handover.getByLabel('Zahl der übergebenen Schlüssel').fill('1');
  await handover.getByRole('button', { name: 'Übergabe bestätigen' }).click();
  await expect(handover.getByRole('status').getByText(/^Bestätigt am /)).toBeVisible();
  await buyerHandover
    .getByLabel('Ich habe das Auto, die Schlüssel und die genannten Unterlagen erhalten.')
    .check();
  await confirm.click();
  await expect(
    buyerHandover.getByText(/Der Verkäufer hat die Übergabe gerade geändert/),
  ).toBeVisible();
  await expect(
    buyerHandover.getByLabel(
      'Ich habe das Auto, die Schlüssel und die genannten Unterlagen erhalten.',
    ),
  ).not.toBeChecked();
  await expect(buyerHandover.getByRole('definition').filter({ hasText: /^1$/ })).toBeVisible();

  await buyerHandover
    .getByLabel('Deine Bemerkung (freiwillig)')
    .fill('Serviceheft kommt per Post.');
  await buyerHandover
    .getByLabel('Ich habe das Auto, die Schlüssel und die genannten Unterlagen erhalten.')
    .check();
  await confirm.click();
  await expect(
    buyer.getByText('Empfang bestätigt – die Übergabe ist abgeschlossen.'),
  ).toBeVisible();
  await expect(buyer.getByText(/^Übergabe abgeschlossen am /)).toBeVisible();
  await expect(buyerHandover.getByRole('heading', { name: 'Übergabe' })).toBeFocused();
  await expect(
    buyerHandover.getByText(/Der Käufer hat den Empfang am .* bestätigt\./),
  ).toBeVisible();
  await expect(buyerHandover.getByText('Serviceheft kommt per Post.')).toBeVisible();
  await expect(buyerHandover.getByRole('button')).toHaveCount(0);
  await expectAccessible(buyer);

  // Both see it, and nothing can be changed any more.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText(/^Übergabe abgeschlossen am /)).toBeVisible();
  await expect(handover.getByRole('button')).toHaveCount(0);
  await expect(handover.getByText('Serviceheft kommt per Post.')).toBeVisible();
  await expect(contract.getByRole('button', { name: 'Speichern' })).toHaveCount(0);
  const counterpart = page.getByRole('region', { name: 'Die andere Seite' });
  await expect(counterpart.getByText(/seht ihr beide diesen Kauf/)).toBeVisible();
  await expect(counterpart.getByRole('button')).toHaveCount(0);

  // Afterwards each side ticks off its steps, and sees the other side's.
  const buyerAfter = buyer.getByRole('region', { name: 'Nach der Übergabe' });
  await buyerAfter.getByRole('checkbox', { name: /^Auto auf dich ummelden/ }).check();
  await expect(buyerAfter.getByText(/– erledigt am /)).toBeVisible();
  await expect(buyerAfter.getByText(/Sag dem Verkäufer danach Bescheid/)).toBeVisible();
  await expect(
    buyerAfter.getByRole('listitem').filter({ hasText: 'Verkauf der Zulassungsbehörde melden' }),
  ).toContainText('noch offen');
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  const after = page.getByRole('region', { name: 'Nach der Übergabe' });
  await expect(
    after.getByText(
      /Der Käufer hat am .* abgehakt, dass er das Auto umgemeldet oder abgemeldet hat/,
    ),
  ).toBeVisible();
  await expect(
    after.getByRole('listitem').filter({ hasText: 'Auto auf sich ummelden' }),
  ).toContainText('erledigt am');
  // What only concerns one side stays in its own list.
  await expect(after.getByRole('listitem').filter({ hasText: 'Mein Auto' })).toHaveCount(0);
  await expect(buyerAfter.getByRole('listitem').filter({ hasText: 'Kfz-Steuer' })).toHaveCount(0);
  await expect(
    buyerAfter.getByRole('listitem').filter({ hasText: 'Auto aus seinen Konten entfernen' }),
  ).toContainText('noch offen');
  await expect(buyerAfter.getByText(/Laut Vertrag \(§ 6\) löst der Verkäufer/)).toBeVisible();
  // Two ticks in a row are both kept.
  await after.getByRole('checkbox', { name: /^Verkauf der Versicherung melden/ }).check();
  await after.getByRole('checkbox', { name: /^Auto aus deinen Konten entfernen/ }).check();
  await expect(after.getByText(/– erledigt am /)).toHaveCount(2);
  await expectAccessible(page);
  await page.reload();
  await expect(
    after.getByRole('checkbox', { name: /^Verkauf der Versicherung melden/ }),
  ).toBeChecked();
  await expect(
    after.getByRole('checkbox', { name: /^Auto aus deinen Konten entfernen/ }),
  ).toBeChecked();
  await expect(
    after.getByRole('checkbox', { name: /^Verkauf der Zulassungsbehörde melden/ }),
  ).not.toBeChecked();

  await page.goto('/kauf');
  await expect(page.getByText(/Übergabe abgeschlossen am /)).toBeVisible();
  await buyerContext.close();
});

test('the terms and the privacy policy describe the shared sale, linked before joining', async ({
  page,
}) => {
  await page.goto('/kauf/bedingungen');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Nutzungsbedingungen für den gemeinsamen Kauf' }),
  ).toBeVisible();
  await expect(page.getByText(/nehmen wir nie Geld an/)).toBeVisible();
  await page.getByRole('link', { name: 'Datenschutzerklärung' }).click();
  const section = page.getByRole('heading', {
    level: 2,
    name: 'Gemeinsamer Kauf (Privatkauf-Begleiter)',
  });
  await expect(section).toBeVisible();
  await expect(page.getByText(/Geburtsdatum und Ausweisnummer speichern wir nicht/)).toBeVisible();
  await expect(page.getByText('kc_sale', { exact: true })).toBeVisible();

  await registerFromStart(page);
  await page.goto('/kauf');
  await expect(
    page.getByRole('link', { name: 'Nutzungsbedingungen für den gemeinsamen Kauf' }),
  ).toBeVisible();
  // In a new tab, so nothing entered is lost; the section appears only once the configuration
  // has loaded, and the page still goes there.
  const [privacy] = await Promise.all([
    page.context().waitForEvent('page'),
    page
      .getByRole('main')
      .getByRole('link', { name: /^Datenschutzerklärung/ })
      .click(),
  ]);
  await expect(
    privacy.getByRole('heading', { level: 2, name: 'Gemeinsamer Kauf (Privatkauf-Begleiter)' }),
  ).toBeInViewport();
});

test('the guide to the private sale leads into the shared sale and counts nothing', async ({
  page,
}) => {
  const counted: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/events')) counted.push(request.postData() ?? '');
  });
  await page.goto('/privat-kaufen-verkaufen?k=forum');
  const start = page.getByRole('link', { name: 'Gemeinsamen Kauf anlegen' });
  await expect(start).toBeVisible();
  await expect(page.getByText('In Arbeit', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Starten' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'Der gemeinsame Kauf' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Was wir bauen' })).toHaveCount(0);
  await expect(
    page
      .getByRole('navigation', { name: 'Inhalt' })
      .getByRole('link', { name: 'Der gemeinsame Kauf' }),
  ).toBeVisible();
  await expect(
    page.getByText(/Er gilt 14 Tage; die andere Seite braucht kein Konto/),
  ).toBeVisible();
  await start.click();
  await expect(page).toHaveURL(/\/kauf$/);
  await expect(page.getByRole('link', { name: 'Kostenloses Konto erstellen' })).toBeVisible();
  expect(counted.filter((body) => body.includes('concept_'))).toEqual([]);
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
