import { SOH_GUIDE } from '@kaufcheck/catalog/battery';
import { Link } from 'react-router';
import { BatteryGuide } from '../../features/battery/BatteryGuide';
import { formatNumber } from '../../lib/format';
import { GuideLayout, type TocEntry } from '../guides/GuideLayout';
import { Source } from './Source';

export const EV_BATTERY_CONCEPT_PATH = '/e-auto-akku';

const ADAC_USED_EV =
  'https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/elektroauto/elektroautos-gebraucht-kaufen-2026/';
const ADAC_HESSEN_THUERINGEN =
  'https://www.adac.de/der-adac/regionalclubs/hessen-thueringen/sicherheit-mobilitaet/gebrauchte-elektroautos/';

const TOC: TocEntry[] = [
  { id: 'akku-lotse', title: 'Akku-Lotse' },
  { id: 'garantie', title: 'Garantie auf den Akku' },
  { id: 'zustand', title: 'Akkuzustand (SoH) einordnen' },
  { id: 'test', title: 'Akku testen lassen' },
  { id: 'fragen', title: 'Fragen an den Verkäufer' },
  { id: 'steuer', title: 'Kfz-Steuer' },
];

/**
 * Judging the battery of a used electric car, with the battery guide. Until
 * 22.12.2026 this was a Phase 0 test page with „Starten“.
 */
export function EvBatteryConceptPage() {
  return (
    <GuideLayout
      path={EV_BATTERY_CONCEPT_PATH}
      eyebrow="E-Auto-Akku"
      title="Gebrauchtes E-Auto: Akku einschätzen"
      updated="Dezember 2026"
      toc={TOC}
      ads={false}
      intro={
        <>
          <p>
            Beim gebrauchten Elektroauto ist der Akku die große Unbekannte. Hier stehen die übliche
            Garantie, die Richtwerte des ADAC, Akku-Tests und deine Fragen an den Verkäufer. Der
            Akku-Lotse zeigt dir die Garantie deines Wunschmodells und ordnet einen genannten
            Akkuzustand ein.
          </p>
          <BatteryGuide />
        </>
      }
    >
      <h2 id="garantie">Garantie auf den Akku</h2>
      <p>
        Bei den meisten Herstellern hat sich eine Garantie von acht Jahren oder 160.000 km auf die
        Antriebsbatterie durchgesetzt. Ein Garantiefall liegt vor, wenn die Restkapazität unter eine
        vom Hersteller festgelegte Grenze fällt – meistens 70 % der nutzbaren Kapazität.
        Elektroautos der ersten Generation hatten oft nur fünf Jahre oder 100.000 km (
        <Source href={ADAC_USED_EV}>ADAC: Gebrauchtes Elektroauto kaufen</Source>).
      </p>
      <p>
        Kläre die Bedingungen für genau dein Wunschauto: Ab wann läuft die Garantie, bis wann, bis
        wie viele Kilometer, und gilt sie auch für dich als zweiten Halter? Ohne genaue
        Wartungsnachweise lassen sich Garantieansprüche schwer durchsetzen (
        <Source href={ADAC_HESSEN_THUERINGEN}>ADAC Hessen-Thüringen</Source>).
      </p>

      <h2 id="zustand">Akkuzustand (SoH) einordnen</h2>
      <p>
        Der Akkuzustand – englisch „State of Health“, kurz SoH – sagt, wie viel der ursprünglichen
        Kapazität noch da ist. Nach Einschätzung der ADAC-Experten sollte er mindestens diese Werte
        haben (<Source href={ADAC_USED_EV}>ADAC</Source>):
      </p>
      <div className="table-scroll">
        <table className="concept-table">
          <caption>Richtwerte des ADAC für den Akkuzustand</caption>
          <thead>
            <tr>
              <th scope="col">Laufleistung</th>
              <th scope="col">Akkuzustand mindestens</th>
            </tr>
          </thead>
          <tbody>
            {SOH_GUIDE.map((row) => (
              <tr key={row.km}>
                <th scope="row">{formatNumber(row.km)} km</th>
                <td>{row.soh} %</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Das sind Richtwerte, keine Garantiegrenze. Liegt ein genannter Wert deutlich darunter, frag
        nach dem Grund und lass den Akku testen.
      </p>

      <h2 id="test">Akku testen lassen</h2>
      <ul>
        <li>
          <strong>Batteriezertifikat:</strong> Es weist den Akkuzustand aus. Achte darauf, dass es
          aktuell ist (<Source href={ADAC_HESSEN_THUERINGEN}>ADAC Hessen-Thüringen</Source>).
        </li>
        <li>
          <strong>Schnelltest:</strong> Ein Diagnosegerät an der OBD-Schnittstelle analysiert in
          etwa 15 Minuten das Batterie-Managementsystem (
          <Source href={ADAC_HESSEN_THUERINGEN}>ADAC Hessen-Thüringen</Source>).
        </li>
        <li>
          <strong>Dauertest:</strong> genauer. Du startest mit vollem Akku und hast sieben Tage
          Zeit, ihn im Alltag unter 10 % zu fahren, ohne zwischendurch zu laden (
          <Source href={ADAC_HESSEN_THUERINGEN}>ADAC Hessen-Thüringen</Source>).
        </li>
        <li>
          Der ADAC bietet mit dem Partner Aviloo einen herstellerunabhängigen Batteriecheck an (
          <Source href={ADAC_USED_EV}>ADAC</Source>).
        </li>
        <li>
          Prüfprotokolle aus der Werkstatt zusammen mit dem Scheckheft schaffen Vertrauen; fehlen
          sie, ist Vorsicht angesagt (<Source href={ADAC_USED_EV}>ADAC</Source>).
        </li>
      </ul>

      <h2 id="fragen">Fragen an den Verkäufer</h2>
      <ul>
        <li>
          Gibt es ein aktuelles Batteriezertifikat oder Prüfprotokoll – von wann, mit welchem Wert?
        </li>
        <li>Gab es Schäden am Akku oder Reparaturen?</li>
        <li>Gibt es Nachweise über die Wartungen in der Werkstatt?</li>
        <li>Welche Ladekabel und welches Zubehör gehören zum Auto?</li>
      </ul>
      <p>
        Halte die Antworten schriftlich im Kaufvertrag fest (
        <Source href={ADAC_USED_EV}>ADAC</Source>) – etwa im{' '}
        <Link to="/kaufvertrag">Kaufvertrag für den privaten Autokauf</Link>.
      </p>

      <h2 id="steuer">Kfz-Steuer</h2>
      <p>
        Elektroautos mit Erstzulassung vom 18.05.2011 bis 31.12.2030 sind zehn Jahre ab der
        Erstzulassung steuerfrei, längstens bis 31.12.2035 (§ 3d KraftStG); die Befreiung bleibt
        beim Halterwechsel erhalten. Was danach gilt, steht beim{' '}
        <Link to="/kfz-steuer-rechner">Kfz-Steuer-Rechner</Link>.
      </p>
    </GuideLayout>
  );
}
