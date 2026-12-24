import { PrivateSaleInviteTokenSchema } from '@kaufcheck/shared';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ApiRequestError } from '../../api/client';
import { useAcceptPrivateSaleInvite, usePreviewPrivateSaleInvite } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { Button, ButtonLink } from '../../components/ui/Button';
import { PageLoading } from '../../components/ui/Spinner';
import { formatDate } from '../../lib/format';
import { PRIVATE_SALE_CONCEPT_PATH } from '../../pages/concepts/PrivateSaleConceptPage';
import { appPageMeta } from '../../seo/pages';
import { usePageMeta } from '../../seo/use-page-meta';
import { RealLinkNotice, SaleGate, SaleTermsLink } from './SaleShared';
import {
  PRIVATE_SALE_PATH,
  privateSalePath,
  readGuestSales,
  REAL_LINK_START,
  rememberGuestSale,
  SIDE_LABEL,
} from './sale-text';

const META = appPageMeta('Einladung zum gemeinsamen Kauf');
const TITLE = 'Einladung zu einem gemeinsamen Kauf';

const errorText = (error: unknown) =>
  error instanceof ApiRequestError
    ? error.message
    : 'Das hat nicht geklappt. Bitte versuch es noch einmal.';

function InviteContent({ token }: { token: string }) {
  const navigate = useNavigate();
  const preview = usePreviewPrivateSaleInvite();
  const accept = useAcceptPrivateSaleInvite();
  const [joinedBefore] = useState(() => readGuestSales().length > 0);
  const { mutate } = preview;

  useEffect(() => {
    mutate(token);
  }, [mutate, token]);

  if (preview.isIdle || preview.isPending) return <PageLoading label="Einladung wird geprüft …" />;
  if (!preview.data)
    // Only for a link the server no longer knows, not for a failure that may pass.
    return joinedBefore &&
      preview.error instanceof ApiRequestError &&
      preview.error.status === 404 ? (
      // The used link is the guest's most likely way back.
      <Alert
        tone="info"
        title="Diese Einladung gilt nicht mehr"
        actions={<ButtonLink to={PRIVATE_SALE_PATH}>Zu deinen Käufen</ButtonLink>}
      >
        <p>
          Bist du über diesen Link schon beigetreten? Dann findest du den Kauf in diesem Browser
          unter „Deine Käufe“. Sonst bitte die andere Seite um einen neuen Link.
        </p>
      </Alert>
    ) : (
      <Alert
        tone="warning"
        title="Diese Einladung gilt nicht"
        actions={
          <ButtonLink to={PRIVATE_SALE_CONCEPT_PATH} variant="secondary">
            Ratgeber zum Privatkauf
          </ButtonLink>
        }
      >
        <p>{errorText(preview.error)}</p>
      </Alert>
    );
  const invitation = preview.data;
  if (invitation.own)
    return (
      <Alert
        tone="info"
        title="Das ist dein eigener Kauf"
        actions={<ButtonLink to={PRIVATE_SALE_PATH}>Zu deinen Käufen</ButtonLink>}
      >
        <p>Schick diesen Link an die andere Seite; sie tritt damit bei.</p>
      </Alert>
    );

  const join = () =>
    accept.mutate(token, {
      onSuccess: ({ id }) => {
        rememberGuestSale(id);
        // Replaces the invitation in the history, so the used link is not kept there.
        void navigate(privateSalePath(id), { replace: true });
      },
    });

  return (
    <div className="stack">
      <section className="card sale-invitation" aria-labelledby="invitation-label">
        <p className="eyebrow">Du bist als {SIDE_LABEL[invitation.you]} eingeladen</p>
        <p className="muted">So nennt die andere Seite das Auto:</p>
        <h2 id="invitation-label">„{invitation.label}“</h2>
        <p>
          Die andere Seite hat diesen Kauf im Privatkauf-Begleiter von KaufCheck angelegt. Ihr geht
          ihn gemeinsam durch, vom Fahrzeug bis zur Ummeldung. Die Einladung gilt bis{' '}
          {formatDate(invitation.expiresAt)} und nur für eine Person.
        </p>
        <ul>
          <li>
            Prüf die Adresszeile: Die Seite muss mit <strong>{REAL_LINK_START}</strong> beginnen.
          </li>
          <li>
            Ein Konto brauchst du nicht. Beim Beitreten speichert dein Browser ein Cookie, das nur
            für diesen Kauf gilt: Es ist dein Schlüssel (siehe{' '}
            <Link to="/datenschutz">Datenschutz</Link>).
          </li>
        </ul>
        <p className="muted">
          Mit „Einladung annehmen“ gelten die <SaleTermsLink />. Was du einträgst, sieht die andere
          Seite; was wir speichern und wann wir es löschen, steht in der{' '}
          <Link to="/datenschutz#gemeinsamer-kauf">Datenschutzerklärung</Link>.
        </p>
        {accept.isError && (
          <Alert tone="error">
            <p>{errorText(accept.error)}</p>
          </Alert>
        )}
        <div>
          <Button variant="primary" loading={accept.isPending} onClick={join}>
            Einladung annehmen
          </Button>
        </div>
      </section>
      <RealLinkNotice />
    </div>
  );
}

/**
 * `/kauf/einladung#<token>`: the invitation link. The token is in the fragment,
 * so it never reaches the server's logs; joining needs a click, so that link
 * previews in messengers do not use the invitation up.
 */
export function InvitePage() {
  usePageMeta(META);
  const location = useLocation();
  const token = location.hash.replace(/^#/, '');
  const complete = PrivateSaleInviteTokenSchema.safeParse({ token }).success;
  return (
    <SaleGate>
      <div className="container page page--auth sale-invite-page">
        <h1>{TITLE}</h1>
        {complete ? (
          <InviteContent token={token} />
        ) : (
          <Alert tone="warning" title="Der Link ist unvollständig">
            <p>
              Öffne den Link aus der Nachricht bitte vollständig – er endet mit einer langen
              Zeichenfolge nach einem #.
            </p>
          </Alert>
        )}
      </div>
    </SaleGate>
  );
}
