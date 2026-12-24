import { PRIVATE_SALE_TERMS_PATH } from '@kaufcheck/shared';
import { ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useConfig } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { ButtonLink } from '../../components/ui/Button';
import { PageLoading } from '../../components/ui/Spinner';
import { PRIVATE_SALE_CONCEPT_PATH } from '../../pages/concepts/PrivateSaleConceptPage';
import { REAL_LINK_START } from './sale-text';

/**
 * The Privatkauf-Begleiter is switched on by the server (in production only
 * once the operator has approved its legal texts). Until the configuration is
 * known nothing is shown; switched off, the pages say so.
 */
function useSaleAvailability(): 'loading' | 'on' | 'off' {
  const config = useConfig();
  if (config.isPending) return 'loading';
  return config.data?.features.privateSale ? 'on' : 'off';
}

export function SaleGate({ children }: { children: ReactNode }) {
  const availability = useSaleAvailability();
  if (availability === 'loading') return <PageLoading />;
  if (availability === 'off')
    return (
      <div className="container page page--auth">
        <h1>Privatkauf-Begleiter</h1>
        <Alert
          tone="info"
          title="Noch nicht freigeschaltet"
          actions={
            <ButtonLink to={PRIVATE_SALE_CONCEPT_PATH} variant="secondary">
              Ratgeber zum Privatkauf
            </ButtonLink>
          }
        >
          <p>
            Den gemeinsamen Kauf für Verkäufer und Käufer schalten wir bald frei. Bis dahin findest
            du die Schritte im Ratgeber.
          </p>
        </Alert>
      </div>
    );
  return <>{children}</>;
}

/** On every sale page: what real links look like and what KaufCheck never does. */
export function RealLinkNotice() {
  return (
    <aside className="sale-notice" aria-label="Echte Links erkennen">
      <ShieldCheck aria-hidden size={20} className="sale-notice__icon" />
      <p>
        Echte Links zu einem Kauf beginnen immer mit <strong>{REAL_LINK_START}</strong>. Bei einem
        Kauf nimmt KaufCheck nie Geld an, verweist nie auf eine Treuhand und fragt nie nach Bank-
        oder Kartendaten. Kommt ein Link zu einem Kauf, der anders beginnt, oder eine
        „Kaufabwicklung“ angeblich von KaufCheck, ist das Betrug (
        <Link to={`${PRIVATE_SALE_CONCEPT_PATH}#bezahlen`}>sicher bezahlen</Link>).
      </p>
    </aside>
  );
}

/**
 * The notice right before creating or joining a sale: names the terms and the privacy policy,
 * both in a new tab, so that nothing entered on the page is lost.
 */
export function SaleTermsNotice({ button, seen }: { button: string; seen?: boolean }) {
  return (
    <p>
      Mit „{button}“ gelten die{' '}
      <Link to={PRIVATE_SALE_TERMS_PATH} target="_blank" rel="noopener">
        Nutzungsbedingungen für den gemeinsamen Kauf
        <span className="visually-hidden"> (öffnet in neuem Tab)</span>
      </Link>
      .{seen && ' Was du einträgst, sieht die andere Seite.'} Was wir speichern und wann wir es
      löschen, steht in der{' '}
      <Link to="/datenschutz#gemeinsamer-kauf" target="_blank" rel="noopener">
        Datenschutzerklärung
        <span className="visually-hidden"> (öffnet in neuem Tab)</span>
      </Link>
      .
    </p>
  );
}
