import {
  answerLabels,
  CONTRACT_LIMITS,
  CONTRACT_STATEMENT_TEXTS,
  CONTRACT_STATEMENTS,
  contractQuestions,
  EMPTY_BUYER_PART,
  EMPTY_SELLER_PART,
  otherSide,
  privateSaleContract,
  privateSalePartErrors,
  validateSaleContract,
  type ContractAnswer,
  type PaperOnly,
  type PrivateSaleBuyerPart,
  type PrivateSaleDetail,
  type PrivateSaleParty,
  type PrivateSaleSellerPart,
} from '@kaufcheck/shared';
import { FileSignature } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ApiRequestError } from '../../api/client';
import { useFetchPrivateSale, useSavePrivateSalePart } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { TextAreaField, TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/toast-context';
import { formatDateTime, formatEuro, formatIsoDay, formatNumber } from '../../lib/format';
import { RadioGroup } from '../sale-contract/SaleContractForm';
import { SIDE_LABEL } from './sale-text';

type Errors = Record<string, string | undefined>;
type Field = { value: string; onChange: (event: { target: { value: string } }) => void };

const ANSWER_ORDER: Exclude<ContractAnswer, ''>[] = ['yes', 'no', 'unknown'];
const PAYMENT_LABELS = {
  cash: 'Bar bei der Übergabe',
  transfer: 'Per Überweisung – das Geld muss vor der Übergabe eingegangen sein',
} as const;

const savedAt = formatDateTime;
const OPEN = 'offen – kreuzt ihr vor der Unterschrift auf dem Papier an';

/**
 * The seller's part as this form offers it. Anything else (which only the API would take) stays
 * out of the PDF, so that it holds nothing the buyer has not seen here.
 */
const offeredParty = (party: PrivateSaleParty): PrivateSaleParty => ({
  ...party,
  representative: '',
});
const offered = (part: PrivateSaleSellerPart): PrivateSaleSellerPart => ({
  ...EMPTY_SELLER_PART,
  party: offeredParty(part.party),
  make: part.make,
  model: part.model,
  vin: part.vin,
  plate: part.plate,
  firstRegistration: part.firstRegistration,
  huUntil: part.huUntil,
  odometerKm: part.odometerKm,
  keys: part.keys,
  answers: part.answers,
  details: part.details,
  knownDefects: part.knownDefects,
  price: part.price,
  payment: part.payment,
  handoverDate: part.handoverDate,
  handoverPlace: part.handoverPlace,
});
/** Whole numbers as saved get their thousands separator; anything else stays as typed. */
const whole = (value: string, format: (value: number) => string) =>
  /^\d+$/.test(value) ? format(Number(value)) : value;

/** The server's messages for the fields, or what the contract's own checks find. */
function serverErrors(error: unknown): Errors {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    Object.entries(error.details?.fieldErrors ?? {}).map(([field, messages]) => [
      field,
      messages[0],
    ]),
  );
}

function PartyFields({
  party,
  onChange,
  errors,
}: {
  party: PrivateSaleParty;
  onChange: (party: PrivateSaleParty) => void;
  errors: Errors;
}) {
  const field = (key: keyof PrivateSaleParty) => ({
    value: party[key],
    onChange: (event: { target: { value: string } }) =>
      onChange({ ...party, [key]: event.target.value }),
    error: errors[`party.${key}`],
  });
  return (
    <fieldset className="sale-contract__group">
      <legend>Deine Angaben</legend>
      <div className="sale-contract__grid">
        <TextField
          label="Name, Vorname"
          autoComplete="name"
          maxLength={CONTRACT_LIMITS.line}
          {...field('name')}
        />
        <TextField
          label="Straße, Hausnummer"
          autoComplete="address-line1"
          maxLength={CONTRACT_LIMITS.line}
          {...field('street')}
        />
        <TextField label="PLZ, Ort" maxLength={CONTRACT_LIMITS.line} {...field('city')} />
        <TextField
          label="Telefon (freiwillig)"
          type="tel"
          autoComplete="tel"
          maxLength={CONTRACT_LIMITS.short}
          {...field('phone')}
        />
        <TextField
          label="E-Mail (freiwillig)"
          type="email"
          autoComplete="email"
          maxLength={CONTRACT_LIMITS.line}
          {...field('email')}
        />
      </div>
    </fieldset>
  );
}

function SellerFields({
  values,
  update,
  errors,
}: {
  values: PrivateSaleSellerPart;
  update: (change: Partial<PrivateSaleSellerPart>) => void;
  errors: Errors;
}) {
  const text = (key: keyof PrivateSaleSellerPart): Field & { error?: string } => ({
    value: values[key] as string,
    onChange: (event) => update({ [key]: event.target.value }),
    error: errors[key],
  });
  return (
    <>
      <fieldset className="sale-contract__group">
        <legend>Das Auto</legend>
        <div className="sale-contract__grid">
          <TextField label="Hersteller" maxLength={CONTRACT_LIMITS.line} {...text('make')} />
          <TextField label="Modell" maxLength={CONTRACT_LIMITS.line} {...text('model')} />
          <TextField
            label="Fahrzeug-Identifizierungsnummer (FIN)"
            hint="Feld E im Fahrzeugschein – mit der Nummer am Auto vergleichen"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={21}
            {...text('vin')}
          />
          <TextField
            label="Amtliches Kennzeichen"
            maxLength={CONTRACT_LIMITS.short}
            {...text('plate')}
          />
          <TextField
            label="Erstzulassung"
            hint="Feld B, zum Beispiel 14.09.2016"
            maxLength={CONTRACT_LIMITS.short}
            {...text('firstRegistration')}
          />
          <TextField
            label="Nächste HU fällig"
            hint="Monat/Jahr von der Prüfplakette, zum Beispiel 09/2027"
            maxLength={7}
            {...text('huUntil')}
          />
          <TextField
            label="Tachostand in km"
            hint="Beim Unterschreiben noch einmal vom Tacho ablesen"
            inputMode="numeric"
            maxLength={9}
            {...text('odometerKm')}
          />
          <TextField
            label="Zahl der Schlüssel"
            inputMode="numeric"
            maxLength={2}
            {...text('keys')}
          />
        </div>
      </fieldset>

      <fieldset className="sale-contract__group">
        <legend>Zustand</legend>
        <p className="field__hint">
          Weißt du etwas nicht, kreuz „Nicht bekannt“ an. Offen lässt du nur, was ihr erst auf dem
          Papier ankreuzen wollt. Der Käufer sieht deine Antworten vor der Unterschrift.
        </p>
        {CONTRACT_STATEMENTS.map((statement) => {
          const labels = answerLabels(statement);
          const answer = values.answers[statement];
          return (
            <div className="sale-contract__statement" key={statement}>
              <RadioGroup
                legend={CONTRACT_STATEMENT_TEXTS[statement].text}
                name={`sale-answer-${statement}`}
                clearable
                value={answer}
                onChange={(next) => update({ answers: { ...values.answers, [statement]: next } })}
                options={ANSWER_ORDER.map((value) => ({ value, label: labels[value] }))}
              />
              {answer === 'yes' && (
                <TextAreaField
                  label={CONTRACT_STATEMENT_TEXTS[statement].detail}
                  rows={2}
                  maxLength={CONTRACT_LIMITS.details}
                  value={values.details[statement]}
                  onChange={(event) =>
                    update({ details: { ...values.details, [statement]: event.target.value } })
                  }
                  error={errors[`details.${statement}`]}
                />
              )}
            </div>
          );
        })}
        <TextAreaField
          label="Weitere bekannte Mängel und Schäden"
          rows={3}
          maxLength={CONTRACT_LIMITS.text}
          {...text('knownDefects')}
        />
      </fieldset>

      <fieldset className="sale-contract__group">
        <legend>Dein Vorschlag für die Bedingungen</legend>
        <p className="field__hint">
          Besprecht Preis und Übergabe miteinander; der Käufer sieht hier, was du einträgst, und
          prüft es vor der Unterschrift.
        </p>
        <div className="sale-contract__grid">
          <TextField
            label="Kaufpreis in Euro"
            hint="Ganze Euro; im Vertrag steht er auch in Worten"
            inputMode="numeric"
            maxLength={9}
            {...text('price')}
          />
          <TextField label="Übergabe am" type="date" {...text('handoverDate')} />
          <TextField
            label="Übergabe in (Ort)"
            maxLength={CONTRACT_LIMITS.line}
            {...text('handoverPlace')}
          />
        </div>
        <RadioGroup
          legend="Bezahlung"
          name="sale-payment"
          clearable
          value={values.payment}
          onChange={(payment) => update({ payment })}
          options={[
            { value: 'cash', label: PAYMENT_LABELS.cash },
            { value: 'transfer', label: PAYMENT_LABELS.transfer },
          ]}
        />
      </fieldset>
    </>
  );
}

/** Your own part: a form, saved for both sides to see. */
function OwnPart({
  sale,
  onDirty,
}: {
  sale: PrivateSaleDetail;
  /** Whether something typed is not saved yet. */
  onDirty: (dirty: boolean) => void;
}) {
  const toast = useToast();
  const save = useSavePrivateSalePart(sale.id);
  const side = sale.you;
  const stored = sale.parts[side];
  const [seller, setSeller] = useState<PrivateSaleSellerPart>(
    sale.parts.seller?.values ?? EMPTY_SELLER_PART,
  );
  const [buyer, setBuyer] = useState<PrivateSaleBuyerPart>(
    sale.parts.buyer?.values ?? EMPTY_BUYER_PART,
  );
  const [checked, setChecked] = useState<Errors | null>(null);
  const [dirty, setDirtyState] = useState(false);
  // Counts the changes, so that a save does not overwrite what was typed while it was on its way.
  const edits = useRef(0);
  const setDirty = (next: boolean) => {
    setDirtyState(next);
    onDirty(next);
  };
  const form = useRef<HTMLFormElement>(null);
  const values = side === 'seller' ? seller : buyer;
  const errors: Errors = { ...serverErrors(save.error), ...(checked ?? {}) };

  // Asks before leaving the page while something is not saved.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const changed = () => {
    edits.current += 1;
    setDirty(true);
    if (checked) setChecked(null);
    if (save.isError) save.reset();
  };
  const updateSeller = (change: Partial<PrivateSaleSellerPart>) => {
    changed();
    setSeller((current) => ({ ...current, ...change }));
  };
  const setParty = (party: PrivateSaleParty) => {
    changed();
    if (side === 'seller') setSeller((current) => ({ ...current, party }));
    else setBuyer({ party });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = privateSalePartErrors(side, values);
    if (Object.keys(found).length > 0) {
      setChecked(found);
      // After React has marked the fields, the first one gets the focus.
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    const sent = edits.current;
    save.mutate(values, {
      onSuccess: (saved) => {
        // Typed meanwhile: that stays, still to be saved.
        if (edits.current !== sent) return;
        // As stored: e.g. without characters that only make sense on screen.
        if (saved.parts.seller && side === 'seller') setSeller(saved.parts.seller.values);
        if (saved.parts.buyer && side === 'buyer') setBuyer(saved.parts.buyer.values);
        setDirty(false);
        toast.show(
          sale.counterpart === 'joined'
            ? 'Gespeichert – die andere Seite sieht es jetzt.'
            : 'Gespeichert – die andere Seite sieht es, sobald sie dabei ist.',
        );
      },
      onError: () =>
        requestAnimationFrame(() =>
          form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        ),
    });
  };

  const otherError =
    save.error && Object.keys(serverErrors(save.error)).length === 0
      ? save.error instanceof ApiRequestError
        ? save.error.message
        : 'Das hat nicht geklappt. Bitte versuch es noch einmal.'
      : null;

  return (
    <form ref={form} className="sale-contract sale-part" onSubmit={submit} noValidate>
      <PartyFields party={values.party} onChange={setParty} errors={errors} />
      {side === 'seller' && <SellerFields values={seller} update={updateSeller} errors={errors} />}
      {otherError && <Alert tone="error">{otherError}</Alert>}
      <div className="sale-part__save">
        <Button type="submit" variant="primary" loading={save.isPending}>
          Speichern
        </Button>
        <span className="muted" role="status">
          {dirty
            ? 'Noch nicht gespeichert'
            : stored
              ? `Gespeichert am ${savedAt(stored.updatedAt)}`
              : 'Noch nichts gespeichert'}
        </span>
      </div>
    </form>
  );
}

export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  const filled = rows.filter(([, value]) => value !== '' && value !== null);
  if (filled.length === 0) return <p className="muted">Noch nichts eingetragen.</p>;
  return (
    <dl className="sale-facts">
      {filled.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const partyRows = (party: PrivateSaleParty): [string, ReactNode][] => [
  ['Name', party.name],
  ['Anschrift', [party.street, party.city].filter(Boolean).join(', ')],
  ['Telefon', party.phone],
  ['E-Mail', party.email],
];

/** What the other side saved, to read. */
function OtherPart({ sale }: { sale: PrivateSaleDetail }) {
  const side = otherSide(sale.you);
  const stored = sale.parts[side];
  const label = SIDE_LABEL[side];
  if (!stored)
    return (
      <p className="muted">
        {sale.counterpart === 'joined'
          ? `Vom ${label} ist noch nichts gespeichert.`
          : `Hier erscheint der Teil des ${label}s, sobald jemand über die Einladung beigetreten ist.`}
      </p>
    );
  const seller = side === 'seller' ? sale.parts.seller?.values : undefined;
  return (
    <div className="stack">
      <p className="muted">Zuletzt geändert am {savedAt(stored.updatedAt)}.</p>
      <Facts rows={partyRows(stored.values.party)} />
      {seller && (
        <>
          <h4>Das Auto</h4>
          <Facts
            rows={[
              ['Hersteller und Modell', [seller.make, seller.model].filter(Boolean).join(' ')],
              ['FIN', seller.vin],
              ['Kennzeichen', seller.plate],
              ['Erstzulassung', seller.firstRegistration],
              ['Nächste HU', seller.huUntil],
              ['Tachostand', seller.odometerKm && `${whole(seller.odometerKm, formatNumber)} km`],
              ['Schlüssel', seller.keys],
            ]}
          />
          <h4>Zustand</h4>
          <Facts
            rows={[
              ...CONTRACT_STATEMENTS.map((statement): [string, ReactNode] => {
                const answer = seller.answers[statement];
                const detail = answer === 'yes' ? seller.details[statement] : '';
                return [
                  CONTRACT_STATEMENT_TEXTS[statement].text,
                  answer
                    ? `${answerLabels(statement)[answer]}${detail ? `: ${detail}` : ''}`
                    : OPEN,
                ];
              }),
              ['Weitere bekannte Mängel', seller.knownDefects],
            ]}
          />
          <h4>Vorschlag des Verkäufers für die Bedingungen</h4>
          <Facts
            rows={[
              ['Kaufpreis', whole(seller.price, formatEuro)],
              ['Bezahlung', seller.payment ? PAYMENT_LABELS[seller.payment] : ''],
              ['Übergabe am', formatIsoDay(seller.handoverDate)],
              ['Übergabe in', seller.handoverPlace],
            ]}
          />
          <p className="muted">
            Passt etwas nicht, sprecht darüber: Der Verkäufer ändert seinen Vorschlag hier, oder ihr
            ändert es vor der Unterschrift von Hand im Vertrag – dann in beiden Ausfertigungen, und
            beide zeichnen die Änderung ab.
          </p>
        </>
      )}
    </div>
  );
}

/** The PDF, made in this browser: birth date and ID number only go into it. */
function ContractPdf({ sale, unsaved }: { sale: PrivateSaleDetail; unsaved: boolean }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [paper, setPaper] = useState<PaperOnly>({ idNumber: '', birthDate: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const side = sale.you;
  const fetchSale = useFetchPrivateSale(sale.id);
  const close = () => {
    setOpen(false);
    // Not kept: typed in again for the next PDF.
    setPaper({ idNumber: '', birthDate: '' });
    setErrors({});
  };

  const create = async () => {
    setBusy(true);
    try {
      // What both have saved by now, not when this page was loaded.
      let fresh: PrivateSaleDetail;
      try {
        fresh = await fetchSale();
      } catch {
        toast.show(
          'Der aktuelle Stand konnte nicht geladen werden. Prüf deine Verbindung und versuch es noch einmal.',
        );
        return;
      }
      const empty = { idNumber: '', birthDate: '' };
      const seller = fresh.parts.seller?.values;
      const buyer = fresh.parts.buyer?.values;
      const values = {
        ...privateSaleContract(
          seller ? offered(seller) : null,
          buyer ? { party: offeredParty(buyer.party) } : null,
          side === 'seller' ? { seller: paper, buyer: empty } : { seller: empty, buyer: paper },
        ),
        // The answers the seller takes into the contract, also to questions taken back since.
        questions: contractQuestions(fresh.questions),
      };
      const found = validateSaleContract(values);
      const own = {
        birthDate: found[`${side}.birthDate`],
        idNumber: found[`${side}.idNumber`],
      };
      if (own.birthDate || own.idNumber) {
        setErrors(own);
        return;
      }
      const [{ buildSaleContractPdf, saleContractFileName }, fonts] = await Promise.all([
        import('../sale-contract/contract-pdf'),
        import('../sale-contract/fonts').then((module) => module.loadContractFonts()),
      ]);
      const stand = (['seller', 'buyer'] as const)
        .map((part) => {
          const saved = fresh.parts[part];
          return `${SIDE_LABEL[part]}: ${saved ? savedAt(saved.updatedAt) : 'nichts gespeichert'}`;
        })
        .join(' · ');
      const answers =
        values.questions && fresh.questions.replies
          ? ` · Antworten: ${savedAt(fresh.questions.replies.updatedAt)}`
          : '';
      buildSaleContractPdf(values, fonts, `Stand der Angaben – ${stand}${answers}`).save(
        saleContractFileName(values, new Date()),
      );
      toast.show('Vertrag erstellt – druckt ihn zweimal aus.');
      close();
    } catch (error) {
      console.error('Contract PDF failed', error);
      toast.show(
        'Das PDF konnte nicht erstellt werden. Prüf deine Verbindung und versuch es noch einmal.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="secondary"
        icon={<FileSignature aria-hidden size={18} />}
        onClick={() => setOpen(true)}
      >
        Vertrag als PDF
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title="Vertrag als PDF"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Abbrechen
            </Button>
            <Button variant="primary" loading={busy} onClick={() => void create()}>
              PDF erstellen
            </Button>
          </>
        }
      >
        <div className="stack">
          {unsaved && (
            <Alert tone="warning">
              Du hast Änderungen, die noch nicht gespeichert sind. Ins PDF kommt, was zuletzt
              gespeichert wurde.
            </Alert>
          )}
          <p>
            Dein Geburtsdatum und deine Ausweisnummer kommen nur in dieses PDF; wir speichern sie
            nicht. Beides kannst du auch leer lassen und von Hand eintragen. Geburtsdatum und
            Ausweisnummer der anderen Seite trägt sie selbst auf dem Papier ein.
          </p>
          <TextField
            label="Dein Geburtsdatum"
            type="date"
            value={paper.birthDate}
            onChange={(event) => setPaper({ ...paper, birthDate: event.target.value })}
            error={errors.birthDate}
          />
          <TextField
            label="Deine Ausweis- oder Passnummer"
            hint="Mit dem Ausweis vergleichen; kein Foto oder Scan nötig"
            maxLength={CONTRACT_LIMITS.short}
            autoComplete="off"
            value={paper.idNumber}
            onChange={(event) => setPaper({ ...paper, idNumber: event.target.value })}
            error={errors.idNumber}
          />
        </div>
      </Dialog>
    </>
  );
}

/** The purchase contract of a shared sale: each side fills in its own part (free). */
export function SaleContractSection({
  sale,
  unsavedElsewhere = false,
}: {
  sale: PrivateSaleDetail;
  /** Something that goes into the contract, e.g. the answers, is not saved yet. */
  unsavedElsewhere?: boolean;
}) {
  const other = SIDE_LABEL[otherSide(sale.you)];
  const done = sale.completedAt !== null;
  const ownStored = sale.parts[sale.you];
  // Open while nothing is saved yet; afterwards it stays as the person leaves it.
  const [openAtFirst] = useState(!ownStored);
  const [unsaved, setUnsaved] = useState(false);
  return (
    <section className="sale-contract-section" aria-labelledby="sale-contract-title">
      <h2 id="sale-contract-title">Kaufvertrag</h2>
      <p>
        Kostenlos: Jede Seite füllt ihren Teil aus, dann erstellt ihr das PDF, druckt es zweimal aus
        und unterschreibt beide. Was du hier speicherst, sieht der {other}.
      </p>
      {done ? (
        <Alert tone="info" title="Die Übergabe ist abgeschlossen">
          <p>Die Angaben lassen sich nicht mehr ändern.</p>
        </Alert>
      ) : (
        <details className="sale-part__toggle" open={openAtFirst}>
          <summary>
            Dein Teil als {SIDE_LABEL[sale.you]}
            {ownStored && (
              <span className="muted"> – gespeichert am {savedAt(ownStored.updatedAt)}</span>
            )}
          </summary>
          <OwnPart sale={sale} onDirty={setUnsaved} />
        </details>
      )}
      <h3>Der Teil des {other}s</h3>
      <OtherPart sale={sale} />
      <div className="sale-contract-section__pdf">
        <ContractPdf sale={sale} unsaved={unsaved || unsavedElsewhere} />
        <p className="muted">
          Das PDF entsteht in deinem Browser, mit dem, was beide gespeichert haben. Leere Felder
          füllt ihr von Hand aus.
        </p>
      </div>
    </section>
  );
}
