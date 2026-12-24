import {
  PRIVATE_SALE_DAYS_AFTER_ACTIVITY,
  PRIVATE_SALE_DAYS_AFTER_COMPLETION,
  PRIVATE_SALE_INVITE_DAYS,
} from '../schemas/private-sale';
import { list, operatorLine, paragraph, type LegalContext, type LegalDocument } from './document';
import { formatLegalDay } from './offer';

/** Version of the terms for the shared private sale (ISO day). */
export const PRIVATE_SALE_TERMS_VERSION = '2026-12-24';
export const PRIVATE_SALE_TERMS_PATH = '/kauf/bedingungen';

/**
 * Terms for the free shared private sale (Privatkauf-Begleiter). The terms of KaufCheck Pro
 * say they do not apply to free use, so these stand on their own. Draft until the operator
 * approves them (DECISIONS.md, „Privatkauf-Begleiter: Freigabe“).
 */
export function privateSaleTerms({ operator, siteUrl }: LegalContext): LegalDocument {
  return {
    title: 'Nutzungsbedingungen für den gemeinsamen Kauf',
    subtitle: `Stand: ${formatLegalDay(PRIVATE_SALE_TERMS_VERSION)}`,
    sections: [
      {
        heading: '§ 1 Geltungsbereich und Anbieter',
        blocks: [
          paragraph(
            `(1) Diese Nutzungsbedingungen gelten für den gemeinsamen Kauf (Privatkauf-Begleiter) unter ${siteUrl}/kauf – für die Seite, die einen Kauf anlegt, und für die eingeladene Seite.`,
          ),
          paragraph(
            `(2) Anbieter ist ${operatorLine(operator)} („wir“). Über diese Kontaktdaten erreichst du uns auch mit Fragen und Beschwerden.`,
          ),
          paragraph(
            '(3) Der gemeinsame Kauf ist kostenlos. Die Allgemeinen Geschäftsbedingungen für KaufCheck Pro gelten für ihn nicht.',
          ),
          paragraph('(4) Nutzen kann den gemeinsamen Kauf, wer volljährig ist.'),
        ],
      },
      {
        heading: '§ 2 Was der gemeinsame Kauf ist',
        blocks: [
          paragraph(
            '(1) Verkäufer und Käufer gehen damit einen privaten Autokauf zusammen durch: Jede Seite füllt ihren Teil eines Kaufvertrags aus, der Käufer stellt Fragen aus einer festen Liste und der Verkäufer beantwortet sie, beide halten die Übergabe fest, und danach hakt jede Seite ihre Schritte ab. Den Vertrag kann jede Seite als PDF erstellen, ausdrucken und unterschreiben.',
          ),
          paragraph(
            '(2) Den Kaufvertrag schließen allein Verkäufer und Käufer miteinander, zum Beispiel indem sie den ausgedruckten Vertrag unterschreiben.',
          ),
          paragraph(
            '(3) Der gemeinsame Kauf ist für den Kauf eines gebrauchten Autos zwischen Privatleuten gedacht. Verkauft ein Händler oder Unternehmen an eine Privatperson, passt der Vertrag nicht: Die Gewährleistung darf dann nicht ausgeschlossen werden (§ 476 BGB).',
          ),
          paragraph(
            '(4) Der Vertrag entsteht aus festen Bausteinen und euren Angaben. Wir prüfen weder euren Einzelfall noch eure Angaben, die Personen oder das Auto, und wir beraten nicht rechtlich. Hinweise im gemeinsamen Kauf, etwa zu den Schritten nach der Übergabe, sind allgemein gehalten; ob sie auf euren Fall passen, entscheidet ihr selbst.',
          ),
        ],
      },
      {
        heading: '§ 3 Keine Vermittlung, keine Zahlung',
        blocks: [
          paragraph(
            '(1) Wir sind nicht Partei des Kaufvertrags, vermitteln keine Käufe und handeln für keine Seite. Für das Auto, die Angaben dazu und die Erfüllung des Kaufvertrags sind allein Verkäufer und Käufer verantwortlich.',
          ),
          paragraph(
            '(2) Für einen Kauf zwischen euch nehmen wir nie Geld an, leiten keines weiter, arbeiten mit keinem Treuhanddienst zusammen und fragen nie nach Bank- oder Kartendaten. Verlangt jemand im Zusammenhang mit einem Kauf in unserem Namen eine Zahlung oder schickt einen Link zu einer Zahlungsseite, ist das Betrug.',
          ),
        ],
      },
      {
        heading: '§ 4 Zugang',
        blocks: [
          paragraph(
            `(1) Wer einen Kauf anlegt, braucht ein KaufCheck-Konto und lädt die andere Seite mit einem Link ein. Der Link gilt ${PRIVATE_SALE_INVITE_DAYS} Tage und für eine Person. Die eingeladene Seite braucht kein Konto: Ihr Browser erhält beim Beitritt einen Schlüssel, der nur für diesen Kauf und nur in diesem Browser gilt. Löschst du dort die Cookies oder wechselst du das Gerät, kommst du nicht mehr in den Kauf; bis zum Abschluss der Übergabe kann dich die andere Seite neu einladen, danach nicht mehr. Dafür entfernt sie dich zuerst; was du eingetragen hast, ist dann gelöscht. Bewahre das PDF des Vertrags deshalb selbst auf.`,
          ),
          paragraph(
            `(2) Wer den Link hat, kann beitreten. Gib ihn deshalb nur der anderen Seite des Kaufs. Echte Links zu einem Kauf beginnen immer mit ${siteUrl}/kauf/.`,
          ),
          paragraph(
            '(3) Die eingeladene Seite kann den Kauf jederzeit verlassen. Bis zum Abschluss der Übergabe kann die Seite, die den Kauf angelegt hat, sie auch entfernen und dann jemand anderen einladen. Den ganzen Kauf löschen kann nur, wer ihn angelegt hat.',
          ),
        ],
      },
      {
        heading: '§ 5 Deine Angaben',
        blocks: [
          paragraph(
            '(1) Trag nur ein, was stimmt. Angaben zu anderen Personen, etwa zum eingetragenen Halter oder zu einem Vertreter, trägst du nur ein, soweit du das darfst.',
          ),
          paragraph(
            '(2) Was du einträgst, sieht die andere Seite. Nutze den gemeinsamen Kauf nur für diesen Kauf:',
          ),
          list([
            'keine Links zu anderen Seiten, keine Werbung und keine Zahlungsaufforderungen in den Textfeldern,',
            'nichts, womit du jemanden täuschen, unter Druck setzen oder von KaufCheck weglocken willst.',
          ]),
          paragraph(
            'Den Namen des Kaufs sieht schon, wer nur den Einladungslink hat. Links, E-Mail-Adressen und Telefonnummern darin lehnt unser Server deshalb automatisch ab.',
          ),
          paragraph(
            `(3) Verstößt ein Eintrag gegen diese Regeln oder gegen Gesetze, etwa ein Link zu einer gefälschten Zahlungsseite, kannst du ihn uns über die Kontaktdaten in § 1 Abs. 2 melden, am besten mit dem Link zum Kauf und einer kurzen Begründung. Wir prüfen jede Meldung und sagen dir, wie wir entschieden haben.`,
          ),
          paragraph(
            '(4) Verstößt jemand gegen diese Regeln oder gegen Gesetze, dürfen wir seine Einträge entfernen, den Zugang seiner Seite sperren oder, wenn das nicht reicht, den Kauf löschen. Wen eine solche Maßnahme trifft, dem nennen wir die Gründe, soweit wir ihn erreichen können.',
          ),
          paragraph(
            '(5) Auch Antworten auf die Fragen des Käufers und Einträge zur Übergabe können rechtlich zählen, wenn sie nicht im Vertrag stehen. Der gemeinsame Kauf weist an diesen Stellen darauf hin.',
          ),
        ],
      },
      {
        heading: '§ 6 Speicherdauer',
        blocks: [
          paragraph(
            `(1) Wir löschen jeden Kauf mit allem, was darin steht, ${PRIVATE_SALE_DAYS_AFTER_COMPLETION} Tage nach dem Abschluss der Übergabe, spätestens aber ${PRIVATE_SALE_DAYS_AFTER_ACTIVITY} Tage nach der letzten Änderung durch eine Seite. Wer den Kauf angelegt hat, kann ihn vorher löschen; mit seinem Konto wird der Kauf ebenfalls gelöscht.`,
          ),
          paragraph(
            '(2) Bewahre das PDF des Vertrags und deine Unterlagen selbst auf. Nach der Löschung stellen wir nichts davon wieder her.',
          ),
          paragraph(
            `(3) Was wir speichern, wer was sieht und was beim Verlassen eines Kaufs gelöscht wird, steht in der Datenschutzerklärung unter ${siteUrl}/datenschutz.`,
          ),
        ],
      },
      {
        heading: '§ 7 Verfügbarkeit und Änderungen',
        blocks: [
          paragraph(
            '(1) Wir bemühen uns, den gemeinsamen Kauf ohne Unterbrechung bereitzustellen; einen Anspruch darauf gibt es nicht. Wartungsarbeiten oder Störungen können ihn vorübergehend unterbrechen.',
          ),
          paragraph(
            '(2) Wir dürfen den gemeinsamen Kauf ändern, wenn es dafür einen triftigen Grund gibt, etwa neue technische Entwicklungen, eine geänderte Rechtslage oder geänderte Bedingungen von Dienstleistern, die wir einsetzen, und wenn die Änderung für dich zumutbar ist. Was ihr schon eingetragen habt, bleibt bis zur Löschung erhalten.',
          ),
          paragraph(
            '(3) Stellen wir den gemeinsamen Kauf ein, kündigen wir das mindestens 30 Tage vorher im gemeinsamen Kauf an. Bis dahin könnt ihr eure Käufe weiter öffnen, das PDF erstellen und einen Kauf verlassen oder löschen. Zwingt uns ein wichtiger Grund wie eine Sicherheitslücke, Missbrauch oder eine behördliche Anordnung, sofort zu handeln, informieren wir euch, soweit wir können.',
          ),
          paragraph(
            '(4) Diese Nutzungsbedingungen ändern wir für einen laufenden Kauf nur, wenn du der Änderung zustimmst. Ohne deine Zustimmung gelten geänderte Bedingungen nur für neue Käufe.',
          ),
        ],
      },
      {
        heading: '§ 8 Haftung',
        blocks: [
          paragraph(
            '(1) Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung des Lebens, des Körpers oder der Gesundheit, nach dem Produkthaftungsgesetz und soweit wir eine Garantie übernommen haben.',
          ),
          paragraph(
            '(2) Verletzen wir leicht fahrlässig eine Pflicht, deren Erfüllung die ordnungsgemäße Nutzung des gemeinsamen Kaufs überhaupt erst ermöglicht und auf deren Einhaltung du regelmäßig vertrauen darfst (wesentliche Pflicht), haften wir nur für den vorhersehbaren, typischen Schaden.',
          ),
          paragraph(
            '(3) Im Übrigen ist unsere Haftung für leicht fahrlässig verursachte Schäden ausgeschlossen. Diese Beschränkungen gelten auch zugunsten unserer Erfüllungsgehilfen.',
          ),
          paragraph(
            '(4) Die andere Seite des Kaufs handelt nicht für uns. Für ihre Angaben und ihr Verhalten sind wir nicht verantwortlich.',
          ),
        ],
      },
      {
        heading: '§ 9 Datenschutz',
        blocks: [
          paragraph(
            `Wie wir die Daten im gemeinsamen Kauf verarbeiten, steht in der Datenschutzerklärung unter ${siteUrl}/datenschutz im Abschnitt „Gemeinsamer Kauf“.`,
          ),
        ],
      },
      {
        heading: '§ 10 Streitbeilegung',
        blocks: [
          paragraph(
            'Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.',
          ),
        ],
      },
      {
        heading: '§ 11 Anwendbares Recht',
        blocks: [
          paragraph(
            'Es gilt deutsches Recht. Bist du Verbraucherin oder Verbraucher, gilt diese Rechtswahl nur, soweit dir dadurch nicht der Schutz entzogen wird, den dir die zwingenden Bestimmungen des Rechts des Staates gewähren, in dem du deinen gewöhnlichen Aufenthalt hast.',
          ),
        ],
      },
    ],
  };
}
