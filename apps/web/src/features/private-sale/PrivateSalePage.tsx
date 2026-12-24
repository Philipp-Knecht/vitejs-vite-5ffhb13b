import {
  otherSide,
  type PrivateSaleDetail,
  type PrivateSaleDto,
  type PrivateSaleInvite,
} from '@kaufcheck/shared';
import { Copy, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { ApiRequestError } from '../../api/client';
import {
  useDeletePrivateSale,
  useMe,
  usePrivateSale,
  useRemovePrivateSaleGuest,
  useRenewPrivateSaleInvite,
} from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { TextField } from '../../components/ui/Field';
import { PageLoading } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/toast-context';
import { copyText } from '../../lib/clipboard';
import { formatDate } from '../../lib/format';
import { appPageMeta } from '../../seo/pages';
import { usePageMeta } from '../../seo/use-page-meta';
import { RealLinkNotice, SaleGate } from './SaleShared';
import {
  forgetGuestSale,
  isSaleId,
  PRIVATE_SALE_PATH,
  rememberGuestSale,
  SIDE_LABEL,
  YOU_DO,
} from './sale-text';
import { SaleChecklistSection } from './SaleChecklist';
import { SaleContractSection } from './SaleContract';
import { SaleHandoverSection } from './SaleHandover';
import { SalePaymentSection } from './SalePayment';
import { SaleQuestionsSection } from './SaleQuestions';

const META = appPageMeta('Gemeinsamer Kauf');

const STEPS = [
  ['Fahrzeug', 'Die Daten aus Inserat und Fahrzeugschein; beide sehen denselben Stand.'],
  ['Fragen', 'Der Käufer fragt, der Verkäufer antwortet – alles an einem Ort.'],
  ['Kaufvertrag', 'Kostenlos: Jede Seite füllt ihren Teil aus, am Ende gibt es ein PDF.'],
  ['Bezahlung', 'Ein Leitfaden und eine Prüfung von Nachrichten auf bekannte Betrugsmaschen.'],
  ['Übergabe', 'Ein Protokoll mit Tachostand, Schlüsseln und Papieren, das beide bestätigen.'],
  ['Danach', 'Ummeldung, Meldung an die Zulassungsbehörde und an die Versicherung.'],
] as const;

const errorText = (error: unknown) =>
  error instanceof ApiRequestError
    ? error.message
    : 'Das hat nicht geklappt. Bitte versuch es noch einmal.';

/** The invitation as returned once by the server (after creating the sale or renewing the link). */
function freshInvite(state: unknown): PrivateSaleInvite | null {
  const invite = (state as { invite?: unknown } | null)?.invite as PrivateSaleInvite | undefined;
  return invite && typeof invite.url === 'string' && typeof invite.expiresAt === 'string'
    ? invite
    : null;
}

function InviteLink({ invite }: { invite: PrivateSaleInvite }) {
  const toast = useToast();
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  return (
    <div className="sale-invite__link">
      <TextField
        label="Einladungslink"
        readOnly
        value={invite.url}
        onFocus={(event) => event.currentTarget.select()}
      />
      <div className="button-row">
        <Button
          variant="primary"
          icon={<Copy aria-hidden size={18} />}
          onClick={() =>
            void copyText(invite.url).then((copied) =>
              toast.show(copied ? 'Link kopiert' : 'Kopieren ging nicht – markier den Link.'),
            )
          }
        >
          Link kopieren
        </Button>
        {canShare && (
          <Button
            variant="secondary"
            icon={<Share2 aria-hidden size={18} />}
            onClick={() =>
              void navigator
                .share({ title: 'Einladung zum gemeinsamen Kauf', url: invite.url })
                .catch(() => undefined)
            }
          >
            Teilen
          </Button>
        )}
      </div>
      <p className="muted">
        Der Link gilt bis {formatDate(invite.expiresAt)} und nur für eine Person. Wir zeigen ihn nur
        jetzt; brauchst du ihn später noch einmal, erstellst du hier einen neuen.
      </p>
    </div>
  );
}

function Invitation({
  sale,
  initial,
}: {
  sale: PrivateSaleDto;
  initial: PrivateSaleInvite | null;
}) {
  const renew = useRenewPrivateSaleInvite();
  const [made, setMade] = useState<PrivateSaleInvite | null>(initial);
  // Only the link that is open now: not one used up or replaced in the meantime.
  const invite = made && made.expiresAt === sale.inviteExpiresAt ? made : null;
  const other = SIDE_LABEL[otherSide(sale.you)];
  const make = () => renew.mutate(sale.id, { onSuccess: (next) => setMade(next) });

  return (
    <section className="card sale-invite" aria-labelledby="sale-invite-title">
      <h2 id="sale-invite-title">Die andere Seite einladen</h2>
      <p>
        Schick den Link dem {other}, zum Beispiel per Messenger oder E-Mail. Ein Konto braucht er
        nicht.
      </p>
      {invite ? (
        <InviteLink invite={invite} />
      ) : (
        <>
          <p className="muted">
            {sale.counterpart === 'invited' && sale.inviteExpiresAt
              ? `Ein Link ist offen bis ${formatDate(sale.inviteExpiresAt)}. Hast du ihn nicht mehr, erstell einen neuen – der alte gilt dann nicht mehr.`
              : 'Noch ist niemand eingeladen.'}
          </p>
          <div>
            <Button variant="primary" loading={renew.isPending} onClick={make}>
              {sale.counterpart === 'invited' ? 'Neuen Link erstellen' : 'Link erstellen'}
            </Button>
          </div>
        </>
      )}
      {renew.isError && (
        <Alert tone="error">
          <p>{errorText(renew.error)}</p>
        </Alert>
      )}
    </section>
  );
}

function Confirm({
  open,
  title,
  text,
  action,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  action: string;
  busy: boolean;
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Abbrechen
          </Button>
          <Button variant="danger" loading={busy} onClick={onConfirm}>
            {action}
          </Button>
        </>
      }
    >
      <p>{text}</p>
      {Boolean(error) && (
        <Alert tone="error">
          <p>{errorText(error)}</p>
        </Alert>
      )}
    </Dialog>
  );
}

/** What goes with the guest, said to the owner who removes them or to the guest who leaves. */
function removedText(sale: PrivateSaleDetail, guest: 'other' | 'you'): string {
  const done = sale.completedAt !== null;
  const you = guest === 'you';
  const their = you ? 'deine' : 'seine';
  const items = [`${their} Angaben im Kaufvertrag`];
  let kept = 'Die bestätigte Übergabe bleibt';
  if ((you ? sale.you : otherSide(sale.you)) === 'seller') {
    items.push(`${their} Antworten`);
    if (!done && sale.handover.seller) items.push(`${their} Angaben zur Übergabe`);
  } else {
    items.push(`${their} Fragen`);
    // The seller's answers and handover entries were for this buyer: until the completion they
    // go too, after it they stay.
    if (done) kept = 'Die Antworten des Verkäufers und die bestätigte Übergabe bleiben';
    else {
      items.push(`${you ? 'die' : 'deine'} Antworten darauf`);
      if (sale.handover.seller)
        items.push(you ? 'die Angaben des Verkäufers zur Übergabe' : 'deine Angaben zur Übergabe');
    }
  }
  const ticks = sale.checklist[you ? sale.you : otherSide(sale.you)]?.values ?? {};
  if (done && Object.keys(ticks).length > 0)
    items.push(`${their} Häkchen unter „Nach der Übergabe“`);
  const list = `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`;
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} werden gelöscht.${done ? ` ${kept}, bis der Kauf gelöscht wird.` : ''}`;
}

function SaleView({
  sale,
  initialInvite,
}: {
  sale: PrivateSaleDetail;
  initialInvite: PrivateSaleInvite | null;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const removeGuest = useRemovePrivateSaleGuest();
  const remove = useDeletePrivateSale();
  const [confirming, setConfirming] = useState<'remove-guest' | 'leave' | 'delete' | null>(null);
  // Answers not saved yet do not go into the contract: the PDF dialog says so.
  const [answersUnsaved, setAnswersUnsaved] = useState(false);
  const owner = sale.access === 'owner';
  const done = sale.completedAt !== null;
  const other = SIDE_LABEL[otherSide(sale.you)];
  const close = () => {
    setConfirming(null);
    removeGuest.reset();
    remove.reset();
  };

  const confirmed = () => {
    if (confirming === 'delete')
      remove.mutate(sale.id, {
        onSuccess: () => {
          toast.show('Kauf gelöscht');
          void navigate(PRIVATE_SALE_PATH, { replace: true });
        },
      });
    else
      removeGuest.mutate(sale.id, {
        onSuccess: () => {
          if (confirming === 'leave') {
            forgetGuestSale(sale.id);
            toast.show('Du hast den Kauf verlassen');
            void navigate(PRIVATE_SALE_PATH, { replace: true });
          } else {
            toast.show(`${other} entfernt`);
            close();
          }
        },
      });
  };

  return (
    <div className="container page page--narrow sale-page">
      <p className="eyebrow">Privatkauf-Begleiter</p>
      <h1>{sale.label}</h1>
      <p className="sale-lead">
        {YOU_DO[sale.you]} ({SIDE_LABEL[sale.you]}).{' '}
        {sale.counterpart === 'joined'
          ? `Der ${other} ist dabei.`
          : done
            ? `Der ${other} ist nicht mehr dabei.`
            : `Der ${other} ist noch nicht dabei.`}
      </p>
      {sale.completedAt && (
        <Alert tone="success" title={`Übergabe abgeschlossen am ${formatDate(sale.completedAt)}`}>
          <p>
            Der Käufer hat den Empfang bestätigt; ändern lässt sich hier nichts mehr. Am{' '}
            {formatDate(sale.deleteAt)} löschen wir den Kauf mit allem, was darin steht. Heb den
            unterschriebenen Kaufvertrag mit Übergabeprotokoll und Quittung gut auf.
          </p>
          <p>
            <a href="#danach">Was jetzt noch zu tun ist</a>, hakt ihr unten unter „Nach der
            Übergabe“ ab.
          </p>
        </Alert>
      )}

      {owner && !done && sale.counterpart !== 'joined' && (
        <Invitation sale={sale} initial={initialInvite} />
      )}
      {owner && sale.counterpart === 'joined' && (
        <section className="card sale-counterpart" aria-labelledby="sale-counterpart-title">
          <h2 id="sale-counterpart-title">Die andere Seite</h2>
          {done ? (
            <p>
              Der {other} ist über deinen Link beigetreten. Bis zum {formatDate(sale.deleteAt)} seht
              ihr beide diesen Kauf.
            </p>
          ) : (
            <>
              <p>
                Der {other} ist über deinen Link beigetreten. Soll jemand anderes dabei sein,
                entfernst du ihn und lädst neu ein.
              </p>
              <div>
                <Button variant="secondary" onClick={() => setConfirming('remove-guest')}>
                  {other} entfernen
                </Button>
              </div>
            </>
          )}
        </section>
      )}
      {!owner && (
        <section className="card sale-counterpart" aria-labelledby="sale-guest-title">
          <h2 id="sale-guest-title">Dein Zugang</h2>
          <p>
            Du bist über eine Einladung dabei, ohne Konto. Deshalb kommst du nur in diesem Browser
            wieder hierher: Setz dir am besten ein Lesezeichen. Dein Zugang gilt, solange es den
            Kauf gibt – {done ? 'bis' : 'zurzeit bis'} zum {formatDate(sale.deleteAt)}.
            {!done &&
              ' Schau ab und zu vorbei: Verschiebt sich das Löschdatum, übernimmt dein Browser dabei das spätere.'}
          </p>
          <div>
            <Button variant="secondary" onClick={() => setConfirming('leave')}>
              Kauf verlassen
            </Button>
          </div>
        </section>
      )}

      <SaleQuestionsSection sale={sale} onDirty={setAnswersUnsaved} />
      <SaleContractSection sale={sale} unsavedElsewhere={answersUnsaved} />
      <SalePaymentSection sale={sale} />
      <SaleHandoverSection sale={sale} />
      <SaleChecklistSection sale={sale} />

      <section className="sale-steps" aria-labelledby="sale-steps-title">
        <h2 id="sale-steps-title">Die Schritte</h2>
        <ol className="sale-steps__list">
          {STEPS.map(([title, text]) => (
            <li key={title}>
              <strong>{title}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </section>

      <RealLinkNotice />

      <section className="sale-retention" aria-labelledby="sale-retention-title">
        <h2 id="sale-retention-title">Wann dieser Kauf gelöscht wird</h2>
        <p>
          Am <strong>{formatDate(sale.deleteAt)}</strong> löschen wir diesen Kauf mit allem, was
          darin steht: 30 Tage nach der abgeschlossenen Übergabe, spätestens 90 Tage nach der
          letzten Änderung.
        </p>
        {owner && (
          <div>
            <Button variant="danger" onClick={() => setConfirming('delete')}>
              Kauf jetzt löschen
            </Button>
          </div>
        )}
      </section>

      <Confirm
        open={confirming === 'delete'}
        title="Kauf löschen?"
        text="Der Kauf wird mit allem, was darin steht, sofort gelöscht – auch für die andere Seite."
        action="Kauf löschen"
        busy={remove.isPending}
        error={remove.error}
        onConfirm={confirmed}
        onClose={close}
      />
      <Confirm
        open={confirming === 'remove-guest'}
        title={`${other} entfernen?`}
        text={`Der ${other} kommt dann nicht mehr in diesen Kauf. ${removedText(sale, 'other')}${done ? '' : ' Danach kannst du jemand anderen einladen.'}`}
        action={`${other} entfernen`}
        busy={removeGuest.isPending}
        error={removeGuest.error}
        onConfirm={confirmed}
        onClose={close}
      />
      <Confirm
        open={confirming === 'leave'}
        title="Kauf verlassen?"
        text={`Du kommst dann nicht mehr in diesen Kauf. ${removedText(sale, 'you')}${done ? '' : ' Zurück geht es nur mit einem neuen Link der anderen Seite.'}`}
        action="Kauf verlassen"
        busy={removeGuest.isPending}
        error={removeGuest.error}
        onConfirm={confirmed}
        onClose={close}
      />
    </div>
  );
}

function SaleContent({ id }: { id: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  // Shown once: the link is not kept in the browser history for a reload or the back button.
  const [invite] = useState(() => freshInvite(location.state));
  const hasStateInvite = freshInvite(location.state) !== null;
  useEffect(() => {
    if (hasStateInvite) void navigate(location.pathname, { replace: true, state: null });
  }, [hasStateInvite, location.pathname, navigate]);
  const valid = isSaleId(id);
  const sale = usePrivateSale(id, valid, { live: true });
  const gone = !valid || (sale.error instanceof ApiRequestError && sale.error.status === 404);
  const access = sale.data?.access;
  const signedIn = Boolean(useMe().data?.user);

  useEffect(() => {
    if (gone) forgetGuestSale(id);
    else if (access === 'guest') rememberGuestSale(id);
  }, [gone, access, id]);

  if (valid && sale.isPending) return <PageLoading />;
  // Also when an earlier answer is still cached: the sale was deleted or this browser removed.
  if (gone || !sale.data)
    return (
      <div className="container page page--auth">
        <h1>Gemeinsamer Kauf</h1>
        <Alert
          tone={gone ? 'warning' : 'error'}
          actions={
            <>
              {gone && valid && !signedIn && (
                <ButtonLink to="/anmelden" state={{ returnTo: location.pathname }}>
                  Anmelden
                </ButtonLink>
              )}
              <ButtonLink to={PRIVATE_SALE_PATH} variant={signedIn ? 'primary' : 'secondary'}>
                Zum Privatkauf-Begleiter
              </ButtonLink>
            </>
          }
        >
          <p>{gone && !valid ? 'Diesen Kauf haben wir nicht gefunden.' : errorText(sale.error)}</p>
        </Alert>
      </div>
    );
  return <SaleView sale={sale.data} initialInvite={invite} />;
}

/** `/kauf/:id`: one shared sale, for its owner and for the other side. */
export function PrivateSalePage() {
  usePageMeta(META);
  const { id = '' } = useParams();
  return (
    <SaleGate>
      <SaleContent key={id} id={id} />
    </SaleGate>
  );
}
