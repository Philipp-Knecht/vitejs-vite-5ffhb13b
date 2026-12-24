import type { PrivateSaleDto, SaleSide } from '@kaufcheck/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router';
import { ApiRequestError } from '../../api/client';
import { useCreatePrivateSale, useMe, usePrivateSale, usePrivateSales } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { Button, ButtonLink } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { PageLoading } from '../../components/ui/Spinner';
import { formatDate } from '../../lib/format';
import { appPageMeta } from '../../seo/pages';
import { usePageMeta } from '../../seo/use-page-meta';
import { RealLinkNotice, SaleGate, SaleTermsLink } from './SaleShared';
import { forgetGuestSale, privateSalePath, readGuestSales, YOU_DO } from './sale-text';

const META = appPageMeta('Privatkauf-Begleiter');

const COUNTERPART_STATE: Record<PrivateSaleDto['counterpart'], string> = {
  joined: 'Die andere Seite ist dabei',
  invited: 'Eingeladen, noch nicht beigetreten',
  none: 'Noch niemand eingeladen',
};

function SaleRow({ sale }: { sale: PrivateSaleDto }) {
  return (
    <li className="sale-list__item">
      <Link to={privateSalePath(sale.id)} className="sale-list__link">
        {sale.label}
      </Link>
      <span className="muted">
        {YOU_DO[sale.you]} ·{' '}
        {sale.completedAt
          ? `Übergabe abgeschlossen am ${formatDate(sale.completedAt)}`
          : COUNTERPART_STATE[sale.counterpart]}{' '}
        · Löschung am {formatDate(sale.deleteAt)}
      </span>
    </li>
  );
}

/** A sale this browser joined by invitation; forgotten once the server no longer knows it. */
function GuestSaleRow({ id, onGone }: { id: string; onGone: (id: string) => void }) {
  const sale = usePrivateSale(id);
  const gone = sale.error instanceof ApiRequestError && sale.error.status === 404;
  useEffect(() => {
    if (!gone) return;
    forgetGuestSale(id);
    onGone(id);
  }, [gone, id, onGone]);
  if (!sale.data) return null;
  return <SaleRow sale={sale.data} />;
}

function NewSaleForm() {
  const navigate = useNavigate();
  const create = useCreatePrivateSale();
  const [side, setSide] = useState<SaleSide | ''>('');
  const [label, setLabel] = useState('');
  const [sideError, setSideError] = useState<string | null>(null);
  const fieldErrors =
    create.error instanceof ApiRequestError ? create.error.details?.fieldErrors : undefined;
  const labelError = fieldErrors?.label?.[0] ?? null;
  const otherError =
    create.error && !labelError && !fieldErrors?.side
      ? create.error instanceof ApiRequestError
        ? create.error.message
        : 'Das hat nicht geklappt. Bitte versuch es noch einmal.'
      : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!side) {
      // Rendered first, so that the first choice gets the focus with its message.
      flushSync(() => setSideError('Bitte wähle, ob du verkaufst oder kaufst.'));
      (event.currentTarget as HTMLFormElement)
        .querySelector<HTMLInputElement>('input[name="sale-side"]')
        ?.focus();
      return;
    }
    create.mutate(
      { side, label },
      {
        onSuccess: (created) =>
          void navigate(privateSalePath(created.sale.id), { state: { invite: created.invite } }),
      },
    );
  };

  return (
    <form className="card sale-new" onSubmit={submit} noValidate>
      <h2>Neuen Kauf anlegen</h2>
      <fieldset
        className="choice-group"
        role="radiogroup"
        aria-labelledby="sale-side-legend"
        aria-invalid={sideError ? true : undefined}
        aria-describedby={sideError ? 'sale-side-error' : undefined}
      >
        <legend id="sale-side-legend">Was hast du vor?</legend>
        {(['seller', 'buyer'] as const).map((value) => (
          <label className="choice" key={value}>
            <input
              type="radio"
              name="sale-side"
              checked={side === value}
              onChange={() => {
                setSide(value);
                setSideError(null);
              }}
            />
            <span>{value === 'seller' ? 'Ich verkaufe ein Auto' : 'Ich kaufe ein Auto'}</span>
          </label>
        ))}
        {sideError && (
          <p className="field__error" id="sale-side-error">
            {sideError}
          </p>
        )}
      </fieldset>
      <TextField
        label="Um welches Auto geht es?"
        hint="Zum Beispiel „VW Golf 7, silber“. Nenn nur das Auto, keine Namen, Links oder Telefonnummern: Wer den Link hat, sieht das schon vor dem Beitritt."
        value={label}
        maxLength={60}
        onChange={(event) => setLabel(event.target.value)}
        error={labelError}
      />
      {otherError && (
        <Alert tone="error">
          <p>{otherError}</p>
        </Alert>
      )}
      <p className="muted">
        Mit „Kauf anlegen und Link erhalten“ gelten die <SaleTermsLink />. Was wir speichern und
        wann wir es löschen, steht in der{' '}
        <Link to="/datenschutz#gemeinsamer-kauf">Datenschutzerklärung</Link>.
      </p>
      <div>
        <Button type="submit" variant="primary" loading={create.isPending}>
          Kauf anlegen und Link erhalten
        </Button>
      </div>
    </form>
  );
}

function SignedOut() {
  const location = useLocation();
  return (
    <div className="stack">
      <p>
        Um einen Kauf anzulegen, brauchst du ein kostenloses Konto. Die andere Seite braucht keins:
        Sie bekommt von dir einen Link.
      </p>
      <div className="button-row">
        <ButtonLink to="/registrieren" state={{ returnTo: location.pathname }}>
          Kostenloses Konto erstellen
        </ButtonLink>
        <ButtonLink to="/anmelden" state={{ returnTo: location.pathname }} variant="secondary">
          Anmelden
        </ButtonLink>
      </div>
    </div>
  );
}

function StartContent() {
  const me = useMe();
  const signedIn = Boolean(me.data?.user);
  const sales = usePrivateSales(signedIn);
  const [guestSales, setGuestSales] = useState(readGuestSales);
  const dropGuestSale = useCallback(
    (gone: string) => setGuestSales((ids) => ids.filter((id) => id !== gone)),
    [],
  );

  if (me.isPending) return <PageLoading />;
  const own = sales.data?.items ?? [];
  const hasAny = own.length > 0 || guestSales.length > 0;

  return (
    <div className="container page page--narrow sale-start">
      <p className="eyebrow">Privat kaufen und verkaufen</p>
      <h1>Privatkauf-Begleiter</h1>
      <p className="sale-lead">
        Verkäufer und Käufer gehen den Kauf gemeinsam durch: Fahrzeug, Fragen, Kaufvertrag,
        Bezahlung, Übergabe und was danach zu tun ist. Wer den Kauf anlegt, schickt der anderen
        Seite einen Link.
      </p>
      {signedIn ? <NewSaleForm /> : <SignedOut />}
      {hasAny && (
        <section className="sale-start__list" aria-labelledby="sale-list-title">
          <h2 id="sale-list-title">Deine Käufe</h2>
          <ul className="sale-list">
            {own.map((sale) => (
              <SaleRow key={sale.id} sale={sale} />
            ))}
            {guestSales
              .filter((id) => !own.some((sale) => sale.id === id))
              .map((id) => (
                <GuestSaleRow key={id} id={id} onGone={dropGuestSale} />
              ))}
          </ul>
        </section>
      )}
      <RealLinkNotice />
    </div>
  );
}

/** `/kauf`: start a shared sale, and the sales of this account and this browser. */
export function PrivateSaleStartPage() {
  usePageMeta(META);
  return (
    <SaleGate>
      <StartContent />
    </SaleGate>
  );
}
