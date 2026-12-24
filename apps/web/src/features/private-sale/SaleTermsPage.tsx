import { privateSaleTerms } from '@kaufcheck/shared';
import { Link } from 'react-router';
import { documentsText } from '../../pages/legal/legal-text';
import { LegalDocumentView, SaveButtons } from '../../pages/legal/LegalDocument';
import { LEGAL_CONTEXT } from '../../pages/legal/site-info';
import { appPageMeta } from '../../seo/pages';
import { usePageMeta } from '../../seo/use-page-meta';
import { SaleGate } from './SaleShared';

const META = appPageMeta('Nutzungsbedingungen für den gemeinsamen Kauf');

/**
 * `/kauf/bedingungen`: the terms of the shared private sale. Behind the same switch as the
 * sale itself: in production only once the operator has approved them.
 */
export function SaleTermsPage() {
  usePageMeta(META);
  const terms = privateSaleTerms(LEGAL_CONTEXT);
  return (
    <SaleGate>
      <div className="container page page--narrow prose">
        <LegalDocumentView document={terms} />
        <p>
          Wie wir die Daten im gemeinsamen Kauf verarbeiten, steht in der{' '}
          <Link to="/datenschutz#gemeinsamer-kauf">Datenschutzerklärung</Link>.
        </p>
        <SaveButtons
          fileName="kaufcheck-nutzungsbedingungen-gemeinsamer-kauf.txt"
          text={() => documentsText([terms])}
        />
      </div>
    </SaleGate>
  );
}
