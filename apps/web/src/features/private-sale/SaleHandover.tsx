import {
  CONTRACT_DOCUMENT_LABELS,
  CONTRACT_DOCUMENTS,
  HANDOVER_NOTE_LIMITS,
  type ContractDocument,
  type PrivateSaleDetail,
  type PrivateSaleHandover,
} from '@kaufcheck/shared';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ApiRequestError } from '../../api/client';
import { useSavePrivateSaleHandover } from '../../api/queries';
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

const pad = (value: number) => String(value).padStart(2, '0');

/** What the seller saved; else the keys from the contract, at this very moment. */
function startEntries(sale: PrivateSaleDetail): Entries {
  const stored = sale.handover.seller?.values;
  if (stored) return stored;
  const now = new Date();
  const part = sale.parts.seller?.values;
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    // Read off together at the handover, not taken from the contract.
    odometerKm: '',
    keys: part?.keys ?? '',
    // The form here does not offer them: they are ticked on the paper contract.
    documents: [],
    remarks: '',
    paid: false,
  };
}

const formatDay = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
};

/** The seller's entries as both sides read them. */
function HandoverFacts({ entries }: { entries: NonNullable<PrivateSaleHandover['seller']> }) {
  const { values } = entries;
  const rows: [string, ReactNode][] = [
    ['Übergabe', `${formatDay(values.date)}, ${values.time} Uhr`],
    ['Tachostand', `${values.odometerKm} km`],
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
  useWarnUnsaved(dirty);
  const errors = fieldErrors(save.error);
  const otherError = save.error && Object.keys(errors).length === 0 ? errorText(save.error) : null;

  const update = (change: Partial<Entries>) => {
    edits.current += 1;
    setDirty(true);
    if (save.isError) save.reset();
    setEntries((current) => ({ ...current, ...change }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const sent = edits.current;
    save.mutate(entries, {
      onSuccess: (saved) => {
        // Changed meanwhile: that stays, still to be confirmed.
        if (edits.current !== sent) return;
        setDirty(false);
        // As stored, e.g. without spare spaces.
        setEntries(startEntries(saved));
        toast.show('Übergabe bestätigt – jetzt bestätigt der Käufer den Empfang.');
      },
    });
  };

  return (
    <form className="sale-part sale-handover__form" onSubmit={submit} noValidate>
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
      </fieldset>
      <TextAreaField
        label="Bemerkungen (freiwillig)"
        hint="Zum Beispiel Schäden seit dem Vertrag, oder was später nachkommt"
        rows={2}
        maxLength={HANDOVER_NOTE_LIMITS.chars}
        value={entries.remarks}
        onChange={(event) => update({ remarks: event.target.value })}
        error={errors.remarks}
      />
      <Alert tone="warning" title="Erst bestätigen, wenn das Geld da ist">
        <p>
          Bar in deiner Hand oder in deinem eigenen Onlinebanking gutgeschrieben. Ein Screenshot
          oder eine E-Mail mit „Zahlungsbestätigung“ beweist nichts.
        </p>
      </Alert>
      <div className="field">
        <label className="consent">
          <input
            type="checkbox"
            className="checkbox"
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
        <Button type="submit" variant="primary" loading={save.isPending}>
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
        <p className="muted">
          Änderst du etwas, bestätigst du neu; der Käufer sieht dann die neue Fassung.
        </p>
      )}
    </form>
  );
}

/** The buyer reads the seller's entries and confirms receiving it all; that completes the sale. */
function BuyerConfirmation({
  sale,
  entries,
}: {
  sale: PrivateSaleDetail;
  entries: NonNullable<PrivateSaleHandover['seller']>;
}) {
  const save = useSavePrivateSaleHandover(sale.id);
  const toast = useToast();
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
  useWarnUnsaved(note.trim() !== '');
  const errors = fieldErrors(save.error);
  const otherError = save.error && Object.keys(errors).length === 0 ? errorText(save.error) : null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { version: entries.updatedAt, note, received },
      { onSuccess: () => toast.show('Empfang bestätigt – der Kauf ist abgeschlossen.') },
    );
  };
  return (
    <form className="sale-part sale-handover__form" onSubmit={submit} noValidate>
      <TextAreaField
        label="Deine Bemerkung (freiwillig)"
        hint="Zum Beispiel, was noch fehlt oder anders ist als eingetragen"
        rows={2}
        maxLength={HANDOVER_NOTE_LIMITS.chars}
        value={note}
        onChange={(event) => {
          if (save.isError) save.reset();
          setNote(event.target.value);
        }}
        error={errors.note}
      />
      <Alert tone="info" title="Vorher am Auto prüfen">
        <p>
          Vergleich Tachostand, Schlüssel und Unterlagen mit den Angaben oben. Stimmt etwas nicht,
          klärt es, bevor du bestätigst: Mit deiner Bestätigung ist der Kauf abgeschlossen, danach
          lässt sich nichts mehr ändern.
        </p>
      </Alert>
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
          <span>Ich habe das Auto, die Schlüssel und die genannten Unterlagen erhalten.</span>
        </label>
        {errors.received && (
          <p className="field__error" id="sale-handover-received-error">
            {errors.received}
          </p>
        )}
      </div>
      {otherError ? (
        <Alert tone="error">{otherError}</Alert>
      ) : (
        changed && (
          <Alert tone="warning">
            Der Verkäufer hat die Übergabe gerade geändert. Sieh sie dir noch einmal an und
            bestätige dann.
          </Alert>
        )
      )}
      <div>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Empfang bestätigen und Kauf abschließen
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
  return (
    <section className="sale-handover" aria-labelledby="sale-handover-title">
      <h2 id="sale-handover-title">Übergabe</h2>
      {!done && (
        <p>
          {sale.you === 'seller'
            ? 'Bei der Übergabe trägst du hier ein, was der Käufer bekommt, und bestätigst, dass du den Kaufpreis vollständig erhalten hast. Bestätigt der Käufer den Empfang, ist der Kauf abgeschlossen.'
            : 'Bei der Übergabe trägt der Verkäufer hier ein, was du bekommst, und bestätigt, dass er den Kaufpreis vollständig erhalten hat. Bestätigst du den Empfang, ist der Kauf abgeschlossen.'}
        </p>
      )}
      <p className="muted">
        Unterschreibt zusätzlich das Übergabeprotokoll und die Quittung im Kaufvertrag: Das Papier
        bleibt, wenn dieser Kauf gelöscht wird.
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
            <p className="muted">Der Kauf ist abgeschlossen.</p>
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
          <BuyerConfirmation sale={sale} entries={seller} />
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
