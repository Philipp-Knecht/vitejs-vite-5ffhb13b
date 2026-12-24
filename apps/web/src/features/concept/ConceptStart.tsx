import { conceptChannel, type ConceptPage } from '@kaufcheck/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button';
import { track } from '../../lib/analytics';

export interface ConceptAlternative {
  to: string;
  title: string;
}

/** The channel the visitor's link names (`?k=forum`), read in the browser only. */
function currentChannel() {
  return conceptChannel(typeof window === 'undefined' ? '' : window.location.search);
}

/**
 * Search engine and ad crawlers render the page too; they are not visitors. „bot/“ catches
 * Googlebot/, bingbot/, Applebot/ …, but not phones with „bot“ in their name.
 */
const CRAWLER =
  /bot\/|adsbot|crawl|spider|slurp|mediapartners|google-inspectiontool|lighthouse|facebookexternalhit/i;

function countConcept(name: 'concept_page_view' | 'concept_start_clicked', path: ConceptPage) {
  if (typeof navigator !== 'undefined' && CRAWLER.test(navigator.userAgent)) return;
  track(name, { path, channel: currentChannel() });
}

/**
 * The test of a planned feature: says plainly that it is still being built, and counts the
 * visit and the click on „Starten“ – nothing about the visitor. After the click it says
 * „Kommt bald“ and points to what already works.
 */
export function ConceptStart({
  path,
  plan,
  missing,
  alternatives,
  count = true,
}: {
  path: ConceptPage;
  /** What the feature will do, one or two sentences. */
  plan: ReactNode;
  /** The feature as the object of „… gibt es noch nicht“, e.g. „Den Akku-Lotsen“. */
  missing: string;
  alternatives: ConceptAlternative[];
  /** False while it is not known yet whether the test still runs: visit and click count later. */
  count?: boolean;
}) {
  const [started, setStarted] = useState(false);
  const done = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (count) countConcept('concept_page_view', path);
  }, [path, count]);
  // Like the visit, the click is counted once it is known that the test still runs.
  useEffect(() => {
    if (count && started) countConcept('concept_start_clicked', path);
  }, [path, count, started]);
  useEffect(() => {
    if (started) done.current?.focus();
  }, [started]);

  const start = () => setStarted(true);

  return (
    <div className="concept-start">
      <p>
        <span className="tag tag--important">In Arbeit</span>
      </p>
      {started ? (
        <div ref={done} tabIndex={-1} className="concept-start__done">
          <h2>Kommt bald</h2>
          <p>
            Danke! {missing} gibt es noch nicht. Dein Klick zeigt uns, wie viele das nutzen würden.
            Bis dahin helfen dir:
          </p>
          <ul>
            {alternatives.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>{item.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <div className="concept-start__plan">{plan}</div>
          <p className="concept-start__note">
            Mit „Starten“ zeigst du uns, dass du das nutzen würdest. Wir zählen nur den Aufruf
            dieser Seite und den Klick – und ob dein Link aus einem Forum oder aus sozialen Medien
            kam. Nichts über dich.
          </p>
          <Button onClick={start}>Starten</Button>
        </>
      )}
    </div>
  );
}
