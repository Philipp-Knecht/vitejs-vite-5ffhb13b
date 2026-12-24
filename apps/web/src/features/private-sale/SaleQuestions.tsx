import {
  EMPTY_SALE_REPLIES,
  SALE_NOTE_LIMITS,
  SALE_QUESTION_TEXTS,
  SALE_QUESTIONS,
  SALE_REPLY_ANSWERS,
  SALE_REPLY_LABELS,
  type PrivateSaleDetail,
  type SaleQuestion,
  type SaleReplies,
  type SaleReply,
} from '@kaufcheck/shared';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api/client';
import { useSavePrivateSaleQuestions } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { TextAreaField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/toast-context';
import { formatDateTime } from '../../lib/format';
import { RadioGroup } from '../sale-contract/SaleContractForm';

const errorText = (error: unknown) =>
  error instanceof ApiRequestError
    ? error.message
    : 'Das hat nicht geklappt. Bitte versuch es noch einmal.';

/** The server's message for each note, by question. */
function noteErrors(error: unknown): Partial<Record<SaleQuestion, string>> {
  if (!(error instanceof ApiRequestError)) return {};
  const errors: Partial<Record<SaleQuestion, string>> = {};
  for (const [field, messages] of Object.entries(error.details?.fieldErrors ?? {})) {
    const question = /^replies\.(\w+)\.note$/.exec(field)?.[1];
    if (question && (SALE_QUESTIONS as readonly string[]).includes(question))
      errors[question as SaleQuestion] = messages[0];
  }
  return errors;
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

function SaveRow({
  label,
  busy,
  dirty,
  savedAt,
}: {
  label: string;
  busy: boolean;
  dirty: boolean;
  savedAt: string | null;
}) {
  return (
    <div className="sale-part__save">
      <Button type="submit" variant="primary" loading={busy}>
        {label}
      </Button>
      <span className="muted" role="status">
        {dirty
          ? 'Noch nicht gespeichert'
          : savedAt
            ? `Gespeichert am ${formatDateTime(savedAt)}`
            : 'Noch nichts gespeichert'}
      </span>
    </div>
  );
}

/** The seller's answer as the buyer reads it; a note counts even without Ja, Nein or Weiß nicht. */
function Answer({ reply }: { reply: SaleReply | undefined }) {
  if (!reply?.answer && !reply?.note) return <p className="muted">Noch keine Antwort.</p>;
  return (
    <p className="sale-question__answer">
      {reply.answer && <strong>{SALE_REPLY_LABELS[reply.answer]}</strong>}
      {reply.note && <span className="sale-question__note">{reply.note}</span>}
      {reply.inContract && (
        <span className="sale-question__contract">Kommt in den Kaufvertrag (§&nbsp;3)</span>
      )}
    </p>
  );
}

/** The buyer picks questions and reads the answers. */
function BuyerQuestions({ sale }: { sale: PrivateSaleDetail }) {
  const toast = useToast();
  const save = useSavePrivateSaleQuestions(sale.id);
  const stored = sale.questions.asked;
  const replies = sale.questions.replies?.values;
  const done = sale.completedAt !== null;
  const [asked, setAsked] = useState<SaleQuestion[]>(stored?.values ?? []);
  const [dirty, setDirty] = useState(false);
  const edits = useRef(0);
  // Only while the form is there: what can no longer be saved is no reason to ask.
  useWarnUnsaved(dirty && !done);
  // What the buyer asks, and what the seller took into the contract even if no longer asked.
  const shown = SALE_QUESTIONS.filter(
    (question) => stored?.values.includes(question) || replies?.[question].inContract,
  );

  const toggle = (question: SaleQuestion, on: boolean) => {
    edits.current += 1;
    setDirty(true);
    if (save.isError) save.reset();
    setAsked((current) =>
      SALE_QUESTIONS.filter((item) => (item === question ? on : current.includes(item))),
    );
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const sent = edits.current;
    save.mutate(
      { asked },
      {
        onSuccess: () => {
          // Ticked meanwhile: that stays, still to be saved.
          if (edits.current !== sent) return;
          setDirty(false);
          toast.show(
            sale.counterpart === 'joined'
              ? 'Gespeichert – der Verkäufer sieht deine Fragen jetzt.'
              : 'Gespeichert – der Verkäufer sieht deine Fragen, sobald er dabei ist.',
          );
        },
      },
    );
  };

  return (
    <>
      {shown.length > 0 && (
        <>
          <h3>Antworten des Verkäufers</h3>
          <ul className="sale-questions__list">
            {shown.map((question) => (
              <li className="sale-question" key={question}>
                <p className="sale-question__text">{SALE_QUESTION_TEXTS[question].text}</p>
                <Answer reply={replies?.[question]} />
                {!stored?.values.includes(question) && (
                  <p className="muted">
                    Diese Frage hast du nicht ausgewählt. Der Verkäufer hat die Antwort aber in den
                    Kaufvertrag übernommen; nur er kann sie wieder herausnehmen.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {!done && (
        <details className="sale-part__toggle" open={shown.length === 0}>
          <summary>
            {shown.length === 0 ? 'Fragen auswählen' : 'Fragen ändern'}
            {stored && (
              <span className="muted"> – gespeichert am {formatDateTime(stored.updatedAt)}</span>
            )}
          </summary>
          <form className="sale-part" onSubmit={submit} noValidate>
            <fieldset className="sale-contract__group">
              <legend>Was willst du vom Verkäufer wissen?</legend>
              <div className="sale-questions__choices">
                {SALE_QUESTIONS.map((question) => (
                  <label className="consent" key={question}>
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={asked.includes(question)}
                      onChange={(event) => toggle(question, event.target.checked)}
                    />
                    <span>{SALE_QUESTION_TEXTS[question].text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
            <SaveRow
              label="Fragen speichern"
              busy={save.isPending}
              dirty={dirty}
              savedAt={stored?.updatedAt ?? null}
            />
          </form>
        </details>
      )}
    </>
  );
}

/** The seller answers the questions the buyer asks. */
function SellerReplies({
  sale,
  onDirty,
}: {
  sale: PrivateSaleDetail;
  onDirty?: (dirty: boolean) => void;
}) {
  const toast = useToast();
  const save = useSavePrivateSaleQuestions(sale.id);
  const stored = sale.questions.replies;
  const askedNow = sale.questions.asked?.values ?? [];
  const done = sale.completedAt !== null;
  const [replies, setReplies] = useState<SaleReplies>(stored?.values ?? EMPTY_SALE_REPLIES);
  const [dirty, setDirty] = useState(false);
  // Follows what is stored while nothing is typed. Once the buyer is gone, so are the answers
  // written for them: nothing of them stays in the form, not even what was typed but not saved.
  const seen = { at: stored?.updatedAt ?? null, gone: sale.questions.asked === null };
  const [seenBefore, setSeenBefore] = useState(seen);
  if (seen.at !== seenBefore.at || seen.gone !== seenBefore.gone) {
    setSeenBefore(seen);
    const buyerLeft = seen.gone && !seenBefore.gone;
    if (buyerLeft || !stored || !dirty) {
      setReplies(stored?.values ?? EMPTY_SALE_REPLIES);
      setDirty(false);
    }
  }
  // What the buyer asks, and what is in the contract even if the buyer took the question back:
  // only the seller takes an answer out of the contract again.
  // A tick not saved yet goes with a question the buyer takes back, like any unsaved edit.
  const asked = SALE_QUESTIONS.filter(
    (question) => askedNow.includes(question) || stored?.values[question].inContract,
  );
  const edits = useRef(0);
  const form = useRef<HTMLFormElement>(null);
  const tickHint = useId();
  // Only while the form is there: what can no longer be saved is no reason to ask.
  const unsaved = dirty && !done && asked.length > 0;
  useWarnUnsaved(unsaved);
  useEffect(() => {
    onDirty?.(unsaved);
    return () => onDirty?.(false);
  }, [unsaved, onDirty]);
  const errors = noteErrors(save.error);

  if (done && asked.length === 0)
    return <p className="muted">Der Käufer hat keine Fragen ausgewählt.</p>;

  if (asked.length === 0)
    return (
      <p className="muted">
        {sale.counterpart === 'joined'
          ? 'Der Käufer hat noch keine Fragen ausgewählt. Sobald er das tut, erscheinen sie hier.'
          : 'Sobald der Käufer dabei ist, kann er hier Fragen auswählen.'}
      </p>
    );

  if (done)
    return (
      <ul className="sale-questions__list">
        {asked.map((question) => (
          <li className="sale-question" key={question}>
            <p className="sale-question__text">{SALE_QUESTION_TEXTS[question].text}</p>
            <Answer reply={stored?.values[question]} />
          </li>
        ))}
      </ul>
    );

  const update = (question: SaleQuestion, change: Partial<SaleReply>) => {
    edits.current += 1;
    setDirty(true);
    if (save.isError) save.reset();
    setReplies((current) => ({ ...current, [question]: { ...current[question], ...change } }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const sent = edits.current;
    // Only what is shown: a question the buyer took back meanwhile keeps what was saved.
    const shown = Object.fromEntries(
      SALE_QUESTIONS.map((question) => [
        question,
        asked.includes(question)
          ? replies[question]
          : (stored?.values[question] ?? EMPTY_SALE_REPLIES[question]),
      ]),
    ) as SaleReplies;
    save.mutate(
      { replies: shown },
      {
        onSuccess: (saved) => {
          if (edits.current !== sent) return;
          // As stored: e.g. without spare spaces in the notes.
          if (saved.questions.replies) setReplies(saved.questions.replies.values);
          setDirty(false);
          toast.show('Gespeichert – der Käufer sieht deine Antworten jetzt.');
        },
        onError: () =>
          requestAnimationFrame(() =>
            form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
          ),
      },
    );
  };
  // A message the form cannot show at a field (e.g. for a question taken back meanwhile).
  const otherError =
    save.error && !asked.some((question) => errors[question]) ? errorText(save.error) : null;

  return (
    <form ref={form} className="sale-part sale-replies" onSubmit={submit} noValidate>
      <p id={tickHint} className="visually-hidden">
        Mit dem Haken haftest du für die Antwort wie für die Angaben im Kaufvertrag; mehr dazu im
        Hinweis „Was in den Kaufvertrag kommt“.
      </p>
      {asked.map((question) => (
        <div className="sale-reply" key={question}>
          <RadioGroup
            legend={SALE_QUESTION_TEXTS[question].text}
            name={`reply-${question}`}
            value={replies[question].answer}
            options={SALE_REPLY_ANSWERS.map((answer) => ({
              value: answer,
              label: SALE_REPLY_LABELS[answer],
            }))}
            onChange={(answer) => update(question, { answer })}
          />
          {!askedNow.includes(question) && (
            <p className="muted" id={`${tickHint}-${question}`}>
              Der Käufer hat diese Frage nicht ausgewählt. Die Antwort kommt weiter in den
              Kaufvertrag, bis du den Haken entfernst und speicherst.
            </p>
          )}
          <TextAreaField
            label={
              <>
                Anmerkung (freiwillig)
                <span className="visually-hidden">
                  , Frage: {SALE_QUESTION_TEXTS[question].short}
                </span>
              </>
            }
            hint={SALE_QUESTION_TEXTS[question].hint}
            rows={2}
            maxLength={SALE_NOTE_LIMITS.chars}
            value={replies[question].note}
            onChange={(event) => update(question, { note: event.target.value })}
            error={errors[question]}
          />
          {SALE_QUESTION_TEXTS[question].contract && (
            <label className="consent">
              <input
                type="checkbox"
                className="checkbox"
                checked={replies[question].inContract && replies[question].answer !== ''}
                disabled={replies[question].answer === ''}
                onChange={(event) => update(question, { inContract: event.target.checked })}
                aria-describedby={
                  askedNow.includes(question) ? tickHint : `${tickHint} ${tickHint}-${question}`
                }
              />
              <span>
                In den Kaufvertrag übernehmen
                <span className="visually-hidden">
                  , Frage: {SALE_QUESTION_TEXTS[question].short}
                </span>
                {replies[question].answer === '' && (
                  <span className="muted"> – erst nach einer Antwort</span>
                )}
              </span>
            </label>
          )}
        </div>
      ))}
      {otherError && <Alert tone="error">{otherError}</Alert>}
      <SaveRow
        label="Antworten speichern"
        busy={save.isPending}
        dirty={dirty}
        savedAt={stored?.updatedAt ?? null}
      />
    </form>
  );
}

/** Questions about the car: the buyer picks them from a fixed list, the seller answers. */
export function SaleQuestionsSection({
  sale,
  onDirty,
}: {
  sale: PrivateSaleDetail;
  /** Whether the seller has answers that are not saved yet (they may go into the contract). */
  onDirty?: (dirty: boolean) => void;
}) {
  return (
    <section className="sale-questions" aria-labelledby="sale-questions-title">
      <h2 id="sale-questions-title">Fragen zum Auto</h2>
      <p>
        {sale.you === 'buyer'
          ? 'Wähl aus, was du vom Verkäufer wissen willst. Er antwortet mit Ja, Nein oder Weiß nicht und kann kurz etwas dazu schreiben.'
          : 'Der Käufer wählt Fragen aus einer festen Liste. Du antwortest mit Ja, Nein oder Weiß nicht und kannst kurz etwas dazu schreiben; der Käufer sieht es, sobald du speicherst.'}
      </p>
      <p className="muted">
        Unfälle, Mängel, Papiere und Schlüssel fragt der Kaufvertrag weiter unten selbst ab.
      </p>
      {sale.you === 'seller' ? (
        sale.completedAt === null && (
          <Alert tone="info" title="Was in den Kaufvertrag kommt">
            <p>
              Antworte nach bestem Wissen, und wähl „Weiß nicht“, wenn du es nicht sicher weißt: Wer
              wissentlich falsch oder ins Blaue hinein antwortet, haftet dafür auch ohne Haken, und
              der Ausschluss der Sachmängelhaftung im Vertrag hilft dann nicht.
            </p>
            <p>
              Mit dem Haken „In den Kaufvertrag übernehmen“ wird eine Antwort mit ihrer Anmerkung
              Teil des Vertrags (§&nbsp;3); schreib in die Anmerkung deshalb nur, was die Antwort
              beschreibt. Ein „Ja“ oder „Nein“ gilt dann als vereinbarte Beschaffenheit: Stimmt es
              bei der Unterschrift nicht, haftest du dafür, auch wenn du es nicht wusstest und die
              Sachmängelhaftung sonst ausgeschlossen ist. Fragt die Frage nur nach deinem Wissen
              („nach Wissen des Verkäufers“, „dem Verkäufer … bekannt“), gibst du nur wieder, was du
              weißt. Ändert sich bis zur Unterschrift etwas, ändere die Antwort vorher und erstell
              das PDF neu. Mängel, die du hier nennst, gehören in den Vertrag: Übernimm die Antwort,
              oder trag sie unter „Weitere bekannte Mängel und Schäden“ ein.
            </p>
          </Alert>
        )
      ) : (
        <Alert tone="info" title="Was davon in den Kaufvertrag kommt">
          <p>
            Nur Antworten, die der Verkäufer in den Kaufvertrag übernimmt, kommen in den Vertrag;
            sie sind hier markiert. Ein „Ja“ oder „Nein“ gilt dort als vereinbarte Beschaffenheit,
            bei Fragen nach dem Wissen des Verkäufers nur als sein Wissen. Mängel, die der Verkäufer
            dort nennt, kaufst du mit: Wegen ihnen hast du keine Rechte. Die anderen Antworten
            werden mit dem Kauf gelöscht. Was dir sonst wichtig ist, schreibt ihr in den Vertrag,
            zum Beispiel von Hand unter „§ 8 Weitere Vereinbarungen“.
          </p>
        </Alert>
      )}
      {sale.completedAt !== null && (
        <Alert tone="info" title="Die Übergabe ist abgeschlossen">
          <p>Fragen und Antworten lassen sich nicht mehr ändern.</p>
        </Alert>
      )}
      {sale.you === 'buyer' ? (
        <BuyerQuestions sale={sale} />
      ) : (
        <SellerReplies sale={sale} onDirty={onDirty} />
      )}
    </section>
  );
}
