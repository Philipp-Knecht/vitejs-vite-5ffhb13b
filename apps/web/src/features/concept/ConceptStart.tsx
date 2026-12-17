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
 * The test of a planned feature: says plainly that it is still being built, and counts the
 * visit and the click on „Starten“ – nothing about the visitor. After the click it says
 * „Kommt bald“ and points to what already works.
 */
export function ConceptStart({
  path,
  plan,
  missing,
  alternatives,
}: {
  path: ConceptPage;
  /** What the feature will do, one or two sentences. */
  plan: ReactNode;
  /** The feature as the subject of „… gibt es noch nicht“. */
  missing: string;
  alternatives: ConceptAlternative[];
}) {
  const [started, setStarted] = useState(false);
  const done = useRef<HTMLDivElement>(null);

  useEffect(() => track('concept_page_view', { path, channel: currentChannel() }), [path]);
  useEffect(() => {
    if (started) done.current?.focus();
  }, [started]);

  const start = () => {
    track('concept_start_clicked', { path, channel: currentChannel() });
    setStarted(true);
  };

  return (
    <div className="concept-start">
      <p>
        <span className="tag tag--important">In Arbeit</span>
      </p>
      {started ? (
        <div ref={done} tabIndex={-1} className="concept-start__done">
          <h2>Kommt bald</h2>
          <p>
            Danke! {missing} gibt es noch nicht. Dein Klick hilft uns zu entscheiden, ob wir das
            bauen. Bis dahin helfen dir:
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
            Mit „Starten“ zeigst du uns, dass du das nutzen würdest. Wir zählen nur den Klick und
            über welchen Link du gekommen bist – nichts über dich.
          </p>
          <Button onClick={start}>Starten</Button>
        </>
      )}
    </div>
  );
}
