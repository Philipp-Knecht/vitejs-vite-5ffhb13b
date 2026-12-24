import {
  CONTRACT_DOCUMENT_LABELS,
  CONTRACT_DOCUMENTS,
  germanMoment,
  HANDOVER_NOTE_LIMITS,
  type ContractDocument,
  type PrivateSaleDetail,
  type PrivateSaleHandover,
} from '@kaufcheck/shared';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ApiRequestError } from '../../api/client';
import { useSavePrivateSaleHandover, useWithdrawPrivateSaleHandover } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { TextAreaField, TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/toast-context';
import { formatDateTime } from '../../lib/format';
import { Facts } from './SaleContract';

const errorText = (error: unknown) =>
  error instanceof ApiRequestError
    ? error.message
    : 'Das hat nicht geklappt. Bitte versuch es noch einmal.';

/** The server's first message for each field. */
function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    Object.entries(error.details?.fieldErrors ?? {}).flatMap(([field, messages]) =>
      messages[0] ? [[field, messages[0]]] : [],
    ),
  );
}

/** Asks before leaving the page while something is not saved. */
function useWarnUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

interface Entries {
  date: string;
  time: string;
  odometerKm: string;
  keys: string;
  documents: ContractDocument[];
  remarks: string;
  paid: boolean;
}

/** What the seller saved; else the keys from the contract, at this very moment in Germany. */
function startEntries(sale: PrivateSaleDetail): Entries {
  const stored = sale.handover.seller?.values;
  if (stored) return stored;
  const part = sale.parts.seller?.values;
  return {
    ...germanMoment(new Date()),
    // Read off together at the handover, not taken from the contract.
    odometerKm: '',
    keys: part?.keys ?? '',
    // The shared contract form does not offer them: they are ticked on the paper contract.
    documents: [],
    remarks: '',
    paid: false,
  };
}

const formatDay = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
};

/** Whole numbers as stored get their thousands separator; anything else stays as it is. */
const whole = (value: string) =>
  /^\d+$/.test(value) ? Number(value).toLocaleString('de-DE') : value;

/** Focuses the first field the server refused, once it is marked. */
const focusInvalid = (form: HTMLFormElement | null) =>
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

/** The seller's entries as both sides read them. */
function HandoverFacts({ entries }: { entries: NonNullable<PrivateSaleHandover['seller']> }) {
  const { values } = entries;
  const rows: [string, ReactNode][] = [
    ['Übergabe', `${formatDay(values.date)}, ${values.time} Uhr`],
    ['Tachostand', `${whole(values.odometerKm)} km`],
    ['Schlüssel', values.keys],
    [
      'Unterlagen',
      values.documents.length > 0 ? (
        <ul className="sale-handover__documents">
          {values.documents.map((document) => (
            <li key={document}>{CONTRACT_DOCUMENT_LABELS[document]}</li>
          ))}
        </ul>
      ) : (
        'Keine angekreuzt'
      ),
    ],
    ['Bemerkungen', values.remarks],
    ['Kaufpreis', 'Der Verkäufer bestätigt, ihn vollständig erhalten zu haben.'],
  ];
  return (
    <>
      <Facts rows={rows} />
      <p className="muted">Vom Verkäufer bestätigt am {formatDateTime(entries.updatedAt)}.</p>
    </>
  );
}

/** The seller enters what is handed over and confirms that the price was paid in full. */
function SellerHandoverForm({ sale }: { sale: PrivateSaleDetail }) {
  const toast = useToast();
  const save = useSavePrivateSaleHandover(sale.id);
  const withdraw = useWithdrawPrivateSaleHandover(sale.id);
  const stored = sale.handover.seller;
  const [entries, setEntries] = useState<Entries>(() => startEntries(sale));
  const [dirty, setDirty] = useState(false);
  // Follows what is stored while nothing is typed: the contract saved meanwhile, or the entries
  // gone with a buyer who left.
  const seen = `${stored?.updatedAt ?? ''}|${sale.parts.seller?.updatedAt ?? ''}`;
  const [seenBefore, setSeenBefore] = useState(seen);
  if (seen !== seenBefore) {
    setSeenBefore(seen);
    if (!dirty) setEntries(startEntries(sale));
  }
  const edits = useRef(0);
  // Date and time as set when the page opened: the moment of confirming, unless changed.
  const [whenChanged, setWhenChanged] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const paidBox = useRef<HTMLInputElement>(null);
  useWarnUnsaved(dirty);
  const errors = fieldErrors(save.error);
  const failed = save.error ?? withdraw.error;
  const otherError = failed && Object.keys(errors).length === 0 ? errorText(failed) : null;

  const update = (change: Partial<Entries>) => {
    edits.current += 1;
    if ('date' in change || 'time' in change) setWhenChanged(true);
    setDirty(true);
    if (save.isError) save.reset();
    if (withdraw.isError) withdraw.reset();
    setEntries((current) => ({ ...current, ...change }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (withdraw.isError) withdraw.reset();
    const sending = stored || whenChanged ? entries : { ...entries, ...germanMoment(new Date()) };
    setEntries(sending);
    const sent = edits.current;
    save.mutate(sending, {
      onSuccess: (saved) => {
        // Changed meanwhile: that stays, still to be confirmed.
        if (edits.current !== sent) return;
        setDirty(false);
        // As stored, e.g. without spare spaces.
        setEntries(startEntries(saved));
        toast.show('Übergabe bestätigt – jetzt bestätigt der Käufer den Empfang.');
      },
      onError: () => focusInvalid(form.current),
    });
  };
  const takeBack = () => {
    if (save.isError) save.reset();
    // What was entered stays in the form, only no longer confirmed. Date and time left as they
    // were become the moment of confirming again: the real handover comes when the money does.
    edits.current += 1;
    setDirty(true);
    setEntries((current) => ({ ...current, paid: false }));
    withdraw.mutate(undefined, {
      onSuccess: () => {
        toast.show('Bestätigung zurückgenommen – der Käufer kann jetzt nichts bestätigen.');
        requestAnimationFrame(() => paidBox.current?.focus());
      },
    });
  };

  return (
    <form ref={form} className="sale-part sale-handover__form" onSubmit={submit} noValidate>
      <div className="sale-contract__grid">
        <TextField
          label="Datum der Übergabe"
          type="date"
          value={entries.date}
          onChange={(event) => update({ date: event.target.value })}
          error={errors.date}
        />
        <TextField
          label="Uhrzeit"
          type="time"
          hint={
            stored || whenChanged
              ? undefined
              : 'Lässt du Datum und Uhrzeit so, gilt der Moment, in dem du bestätigst'
          }
          value={entries.time}
          onChange={(event) => update({ time: event.target.value })}
          error={errors.time}
        />
        <TextField
          label="Tachostand bei der Übergabe in km"
          hint="Lest ihn gemeinsam am Auto ab"
          inputMode="numeric"
          maxLength={12}
          value={entries.odometerKm}
          onChange={(event) => update({ odometerKm: event.target.value })}
          error={errors.odometerKm}
        />
        <TextField
          label="Zahl der übergebenen Schlüssel"
          inputMode="numeric"
          maxLength={2}
          value={entries.keys}
          onChange={(event) => update({ keys: event.target.value })}
          error={errors.keys}
        />
      </div>
      <fieldset className="sale-contract__group">
        <legend>Übergebene Unterlagen</legend>
        <div className="sale-contract__documents">
          {CONTRACT_DOCUMENTS.map((document) => (
            <label className="consent" key={document}>
              <input
                type="checkbox"
                className="checkbox"
                checked={entries.documents.includes(document)}
                onChange={(event) =>
                  update({
                    documents: CONTRACT_DOCUMENTS.filter((item) =>
                      item === document ? event.target.checked : entries.documents.includes(item),
                    ),
                  })
                }
              />
              <span>{CONTRACT_DOCUMENT_LABELS[document]}</span>
            </label>
          ))}
        </div>
        {!entries.documents.includes('registrationPart2') && (
          <p className="muted">
            Den Fahrzeugbrief (Teil II) braucht der Käufer, um das Auto auf sich{' '}
            <Link to="/auto-ummelden">umzumelden</Link>.
          </p>
        )}
      </fieldset>
      <TextAreaField
        label="Bemerkungen (freiwillig)"
        hint="Zum Beispiel Schäden seit Vertragsschluss oder was später nachkommt"
        rows={2}
        maxLength={HANDOVER_NOTE_LIMITS.chars}
        value={entries.remarks}
        onChange={(event) => update({ remarks: event.target.value })}
        error={errors.remarks}
      />
      <Alert tone="warning" title="Erst übergeben, wenn das Geld da ist">
        <p>
          Gib Auto, Schlüssel und Fahrzeugbrief erst heraus, wenn das Geld bar in deiner Hand ist
          oder in deinem eigenen Onlinebanking gutgeschrieben. Ein Screenshot oder eine E-Mail mit
          „Zahlungsbestätigung“ beweist nichts.
        </p>
      </Alert>
      <div className="field">
        <label className="consent">
          <input
            type="checkbox"
            className="checkbox"
            ref={paidBox}
            checked={entries.paid}
            onChange={(event) => update({ paid: event.target.checked })}
            aria-invalid={errors.paid ? true : undefined}
            aria-describedby={errors.paid ? 'sale-handover-paid-error' : undefined}
          />
          <span>Ich habe den Kaufpreis vollständig erhalten.</span>
        </label>
        {errors.paid && (
          <p className="field__error" id="sale-handover-paid-error">
            {errors.paid}
          </p>
        )}
      </div>
      {otherError && <Alert tone="error">{otherError}</Alert>}
      <div className="sale-part__save">
        <Button
          type="submit"
          variant="primary"
          loading={save.isPending}
          disabled={withdraw.isPending}
        >
          Übergabe bestätigen
        </Button>
        <span className="muted" role="status">
          {dirty
            ? stored
              ? 'Geändert – noch nicht bestätigt'
              : 'Noch nicht bestätigt'
            : stored
              ? `Bestätigt am ${formatDateTime(stored.updatedAt)}`
              : 'Noch nicht bestätigt'}
        </span>
      </div>
      {stored && (
        <>
          <p className="muted">
            Änderst du etwas, bestätigst du neu; der Käufer sieht dann die neue Fassung. Fehlt das
            Geld doch, nimm deine Bestätigung zurück und unterschreib die Quittung nicht. Gib nichts
            heraus, bis das Geld da ist.
          </p>
          <div>
            <Button
              variant="secondary"
              onClick={takeBack}
              loading={withdraw.isPending}
              disabled={save.isPending}
            >
              Bestätigung zurücknehmen
            </Button>
          </div>
        </>
      )}
    </form>
  );
}

const RECEIVED_LABEL = 'Ich habe das Auto, die Schlüssel und die genannten Unterlagen erhalten.';

/** The buyer reads the seller's entries and confirms receiving it all; that completes the sale. */
function BuyerConfirmation({
  entries,
  save,
  onConfirmed,
}: {
  entries: NonNullable<PrivateSaleHandover['seller']>;
  /** Kept by the section: this form is gone once the sale is completed. */
  save: ReturnType<typeof useSavePrivateSaleHandover>;
  onConfirmed: () => void;
}) {
  const [note, setNote] = useState('');
  const [received, setReceived] = useState(false);
  // New entries from the seller: nothing stays ticked for what was not seen.
  const [version, setVersion] = useState(entries.updatedAt);
  const [changed, setChanged] = useState(false);
  if (entries.updatedAt !== version) {
    setVersion(entries.updatedAt);
    setChanged(received);
    setReceived(false);
  }
  const form = useRef<HTMLFormElement>(null);
  useWarnUnsaved(note.trim() !== '');
  // Only what was said about the entries shown: after new ones, a change of them is told below.
  const sentFor = save.variables && 'version' in save.variables ? save.variables.version : null;
  const error = sentFor === entries.updatedAt ? save.error : null;
  const errors = fieldErrors(error);
  const otherError = error && Object.keys(errors).length === 0 ? errorText(error) : null;
  const withoutBrief = !entries.values.documents.includes('registrationPart2');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { version: entries.updatedAt, note, received },
      { onSuccess: onConfirmed, onError: () => focusInvalid(form.current) },
    );
  };
  return (
    <form ref={form} className="sale-part sale-handover__form" onSubmit={submit} noValidate>
      <Alert tone="info" title="Vorher prüfen">
        <ul>
          <li>Vergleich die FIN am Auto mit der in den Papieren und im Kaufvertrag.</li>
          <li>
            Lass dir den Ausweis des Verkäufers zeigen. Steht im Fahrzeugbrief jemand anderes, lass
            dir das erklären.
          </li>
          <li>
            Vergleich Datum, Uhrzeit, Tachostand, Schlüssel und Unterlagen mit den Angaben oben.
          </li>
          <li>
            Zahlst du bar, lass dir die Zahlung auf der Quittung im Kaufvertrag unterschreiben.
          </li>
        </ul>
        <p>
          Mehr dazu im <Link to="/kaufvertrag#uebergabe">Ratgeber zum Kaufvertrag</Link>. Du
          bestätigst nur, was du bekommen hast; was im Kaufvertrag steht, gilt weiter. Stimmt etwas
          nicht, klärt es vorher: Danach lässt sich hier nichts mehr ändern.
        </p>
      </Alert>
      {withoutBrief && (
        <Alert tone="warning" title="Der Fahrzeugbrief fehlt in der Liste">
          <p>
            Ohne die Zulassungsbescheinigung Teil II kannst du das Auto nicht auf dich{' '}
            <Link to="/auto-ummelden">ummelden</Link>. Fehlt sie, kann das Auto zum Beispiel noch
            bei einer Bank finanziert sein. Bestätige erst, wenn du sie hast. Hast du sie bekommen,
            bitte den Verkäufer, sie in der Liste anzukreuzen.
          </p>
        </Alert>
      )}
      <TextAreaField
        label="Deine Bemerkung (freiwillig)"
        hint="Zum Beispiel, was anders ist als eingetragen. Fehlt etwas Wichtiges, bestätige noch nicht."
        rows={2}
        maxLength={HANDOVER_NOTE_LIMITS.chars}
        value={note}
        onChange={(event) => {
          if (save.isError) save.reset();
          setNote(event.target.value);
        }}
        error={errors.note}
      />
      <div className="field">
        <label className="consent">
          <input
            type="checkbox"
            className="checkbox"
            checked={received}
            onChange={(event) => {
              if (save.isError) save.reset();
              setChanged(false);
              setReceived(event.target.checked);
            }}
            aria-invalid={errors.received ? true : undefined}
            aria-describedby={errors.received ? 'sale-handover-received-error' : undefined}
          />
          <span>{RECEIVED_LABEL}</span>
        </label>
        {errors.received && (
          <p className="field__error" id="sale-handover-received-error">
            {errors.received}
          </p>
        )}
      </div>
      {otherError && <Alert tone="error">{otherError}</Alert>}
      {/* Always there, so that a change from the seller is read out when it comes. */}
      <div aria-live="polite">
        {!otherError && changed && (
          <p className="field__error">
            Der Verkäufer hat die Übergabe gerade geändert. Sieh sie dir noch einmal an und
            bestätige dann.
          </p>
        )}
      </div>
      <div>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Empfang bestätigen
        </Button>
      </div>
    </form>
  );
}

/** The handover, without photos: the seller enters it, the buyer confirms it. */
export function SaleHandoverSection({ sale }: { sale: PrivateSaleDetail }) {
  const { seller, buyer } = sale.handover;
  const done = sale.completedAt !== null;
  const together = sale.counterpart === 'joined' || sale.access === 'guest';
  const toast = useToast();
  const confirm = useSavePrivateSaleHandover(sale.id);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmed = () => {
    toast.show('Empfang bestätigt – die Übergabe ist abgeschlossen.');
    requestAnimationFrame(() => heading.current?.focus());
  };
  return (
    <section className="sale-handover" aria-labelledby="sale-handover-title">
      <h2 id="sale-handover-title" ref={heading} tabIndex={-1}>
        Übergabe
      </h2>
      {!done && (
        <p>
          {sale.you === 'seller'
            ? 'Bei der Übergabe trägst du hier ein, was der Käufer bekommt, und bestätigst, dass du den Kaufpreis vollständig erhalten hast. Bestätigt der Käufer den Empfang, ist die Übergabe abgeschlossen; danach lässt sich hier nichts mehr ändern.'
            : 'Bei der Übergabe trägt der Verkäufer hier ein, was du bekommst, und bestätigt, dass er den Kaufpreis vollständig erhalten hat. Bestätigst du den Empfang, ist die Übergabe abgeschlossen; danach lässt sich hier nichts mehr ändern.'}
        </p>
      )}
      <p className="muted">
        Was zählt, ist das Papier: Unterschreibt das Übergabeprotokoll und die Quittung im
        Kaufvertrag. Die Bestätigungen hier sind nur eine Hilfe und werden mit dem Kauf gelöscht.
      </p>

      {done ? (
        <>
          {seller && <HandoverFacts entries={seller} />}
          {buyer ? (
            <>
              <p>
                <strong>
                  Der Käufer hat den Empfang am {formatDateTime(buyer.updatedAt)} bestätigt.
                </strong>
              </p>
              {buyer.values.note && <Facts rows={[['Bemerkung des Käufers', buyer.values.note]]} />}
            </>
          ) : (
            <p className="muted">Die Übergabe ist abgeschlossen.</p>
          )}
        </>
      ) : !together ? (
        <p className="muted">
          {sale.you === 'seller'
            ? 'Sobald der Käufer dabei ist, tragt ihr hier die Übergabe ein.'
            : 'Sobald der Verkäufer dabei ist und die Übergabe eingetragen hat, bestätigst du sie hier.'}
        </p>
      ) : sale.you === 'seller' ? (
        <SellerHandoverForm sale={sale} />
      ) : seller ? (
        <>
          <HandoverFacts entries={seller} />
          <BuyerConfirmation entries={seller} save={confirm} onConfirmed={confirmed} />
        </>
      ) : (
        <p className="muted">
          Sobald der Verkäufer die Übergabe eingetragen hat, siehst du sie hier und bestätigst den
          Empfang.
        </p>
      )}
    </section>
  );
}
