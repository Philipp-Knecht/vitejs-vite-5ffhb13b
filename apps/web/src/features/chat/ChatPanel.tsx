import { EMPTY_ANSWERS, type AdvisorAnswers } from '@kaufcheck/catalog';
import {
  CHAT_LIMITS,
  CHAT_PHOTO,
  germanDay,
  withPhotoNote,
  type ChatJump,
} from '@kaufcheck/shared';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CircleAlert,
  ImagePlus,
  Loader2,
  MessageCircleDashed,
  Mic,
  X,
} from 'lucide-react';
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/format';
import { isBoolean, readJson, writeJson } from '../../lib/storage';
import { VehicleHistoryLink } from '../../components/VehicleHistoryLink';
import { ChatCardView } from './ChatCards';
import { ChatText } from './ChatText';
import { registrationVin, spokenAnswer } from './chat-labels';
import { PhotoError, preparePhoto, type PickedPhoto } from './chat-photo';
import { safeHref } from './safe-href';
import type { Chat, ChatItem } from './use-chat';
import {
  advisorQuestion,
  guideStep,
  type GuideAction,
  type GuideAnswer,
  type StepId,
} from './guide';
import { useSpeech } from './use-speech';

/** When an answer failed: the tools work without the assistant. */
const FALLBACK_JUMPS: ChatJump[] = [
  { label: 'Zur Autosuche', href: '/auto-finden' },
  { label: 'Zur Inseratsprüfung', href: '/inserat-pruefen' },
];

const TITLE = 'KI-Assistent von KaufCheck';
const AI_NOTE = 'Antworten kommen von einer KI (Claude von Anthropic) und können Fehler enthalten.';
const DEV_NOTE = 'Entwicklungsmodus: feste Regeln statt KI.';
/** From this many messages left today, the count shows above the input. */
const FEW_LEFT = 5;
const PLACEHOLDER = 'KaufCheck fragen';
const INPUT_LABEL = 'Nachricht an den KI-Assistenten von KaufCheck';
const SPEECH_NOTE =
  'Spracheingabe: Die Sprache erkennt dein Browser. Meist schickt er die Aufnahme dafür an einen Online-Dienst, bei Chrome an Google. Die Diktierfunktion deiner Tastatur geht auch.';
/** Shown before the first use of the microphone; afterwards the button starts right away. */
const SPEECH_NOTE_KEY = 'kaufcheck:speech-note-seen';
const PHOTO_NOTE = `Fotos: Ein Foto geht an die KI (Claude von Anthropic); KaufCheck speichert es nicht. Im Chat auf deinem Gerät bleiben eine Vorschau und die gelesenen Werte. Deck auf einem Fahrzeugschein Name und Anschrift ab. Zählt wie ${CHAT_PHOTO.units} Nachrichten.`;
/** Shown before the first photo; afterwards the button opens the choice right away. */
const PHOTO_NOTE_KEY = 'kaufcheck:photo-note-seen';
/** What the mark of the photo adds to a message. */
const PHOTO_NOTE_CHARS = withPhotoNote('x').length - 1;
/** A long pasted listing scrolls inside its bubble; from here on it can be reached by keyboard. */
const LONG_MESSAGE = 400;
const MAX_INPUT_HEIGHT = 200;
/** Closer than this to the end of the conversation counts as at its end (px). */
const AT_END_PX = 24;

/** On phones Enter adds a line, and the keyboard should not pop up unasked. */
const touchScreen = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

const TEMPORARY_NOTE =
  'Er wird nicht auf diesem Gerät gespeichert und erscheint nicht in deinen Chats. Geprüfte Inserate werden wie sonst gespeichert.';

/**
 * The input floats over the conversation, which goes on behind it: the conversation keeps
 * room for it at its end (--chat-bottom-h, also for the toasts), as tall as it is now.
 */
function useBottomHeight(bottom: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const element = bottom.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() =>
      root.style.setProperty('--chat-bottom-h', `${Math.ceil(element.offsetHeight)}px`),
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--chat-bottom-h');
    };
  }, [bottom]);
}

function Welcome({
  disabled = false,
  exhausted = false,
  temporary = false,
  note = AI_NOTE,
  onAction,
}: {
  /** The placeholder before the assistant is ready: nothing to choose yet. */
  disabled?: boolean;
  /** Today's messages are used up: no question to the assistant. */
  exhausted?: boolean;
  temporary?: boolean;
  /** Who answers: the AI, or the rules of the development mode. */
  note?: string;
  onAction?: (action: GuideAction, answers: AdvisorAnswers) => void;
}) {
  const titleId = useId();
  const [guide, setGuide] = useState<{ step: StepId; trail: StepId[]; answers: AdvisorAnswers }>({
    step: 'start',
    trail: [],
    answers: EMPTY_ANSWERS,
  });
  const question = useRef<HTMLParagraphElement>(null);
  const moved = useRef(false);
  const current = guideStep(guide.step, guide.answers);

  // The next question is read out and the answers follow it in the tab order.
  useEffect(() => {
    if (moved.current) question.current?.focus({ preventScroll: true });
  }, [guide.step]);

  const choose = (answer: GuideAnswer) => {
    const answers = answer.set ? answer.set(guide.answers) : guide.answers;
    const { action } = answer;
    if (action.type !== 'step') {
      onAction?.(action, answers);
      return;
    }
    moved.current = true;
    setGuide({
      step: action.to,
      trail: action.to === 'start' ? [] : [...guide.trail, guide.step],
      answers,
    });
  };
  const back = () => {
    moved.current = true;
    setGuide((state) => ({
      ...state,
      step: state.trail.at(-1) ?? 'start',
      trail: state.trail.slice(0, -1),
    }));
  };

  return (
    <div className="chat__welcome">
      {temporary ? (
        <p className="chat__welcome-lead">
          <strong>Temporärer Chat.</strong> {TEMPORARY_NOTE}
        </p>
      ) : (
        <p className="chat__welcome-lead">
          Willkommen bei KaufCheck, deinem KI-Assistenten für den Gebrauchtwagenkauf!
        </p>
      )}
      <p className="chat__welcome-note">{note}</p>
      {(guide.trail.length > 0 || current.progress) && (
        <div className="chat__guide-bar">
          {guide.trail.length > 0 && (
            <button type="button" className="link-button chat__guide-back" onClick={back}>
              <ArrowLeft aria-hidden size={16} />
              <span>Zurück</span>
            </button>
          )}
          {current.progress && (
            // Read out with the question instead.
            <span className="chat__guide-progress" aria-hidden>
              {current.progress}
            </span>
          )}
        </div>
      )}
      <p className="chat__welcome-title" id={titleId} ref={question} tabIndex={-1}>
        {current.progress && <span className="visually-hidden">{current.progress}: </span>}
        {current.question}
      </p>
      {current.note && <p className="chat__guide-note">{current.note}</p>}
      {/* Three and a half answers show: the half one says there are more to scroll to. */}
      <ul className="chat__starters" aria-labelledby={titleId} key={guide.step}>
        {current.answers.map((answer) => {
          const content = (
            <>
              <span className={`chat__starter-icon chat__starter-icon--${answer.tone}`}>
                <answer.icon aria-hidden size={18} />
              </span>
              <span className="chat__starter-label">{answer.label}</span>
            </>
          );
          const { action } = answer;
          // Nothing can be sent today: a listing is checked on its own page instead.
          const to =
            action.type === 'link'
              ? action.to
              : exhausted && action.type === 'hint'
                ? '/inserat-pruefen'
                : null;
          return (
            <li key={answer.label}>
              {to !== null && !disabled ? (
                <Link to={to} className="chat__starter">
                  {content}
                </Link>
              ) : (
                <button
                  type="button"
                  className="chat__starter"
                  disabled={disabled || (exhausted && action.type === 'ask')}
                  onClick={() => choose(answer)}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AssistantMessage({
  item,
  busy,
  onSubmit,
}: {
  item: Extract<ChatItem, { role: 'assistant' }>;
  busy: boolean;
  onSubmit: (message: string) => void;
}) {
  const working = item.status === 'streaming';
  const running = item.tools.filter((step) => step.status === 'started');
  const vin = registrationVin(item.cards);
  return (
    <div className="chat-message chat-message--assistant">
      {item.text && (
        <div className="chat-message__text">
          <ChatText text={item.text} />
        </div>
      )}
      {working && (running.length > 0 || !item.text) && (
        <p className="chat-message__status">
          <Loader2 aria-hidden size={16} className="spin" />
          {running[0]?.label ?? 'Denke nach'} …
        </p>
      )}
      {item.cards.map((card, index) => (
        <ChatCardView key={`${item.id}-${index}`} card={card} busy={busy} onSubmit={onSubmit} />
      ))}
      {item.status === 'error' && (
        <p className="chat-message__error" role="alert">
          <CircleAlert aria-hidden size={16} /> {item.error}
        </p>
      )}
      {item.fallback && (
        <p className="chat-message__note">
          Diese Antwort kommt von einem anderen Claude-Modell, weil das erste die Anfrage abgelehnt
          hat.
        </p>
      )}
      {item.status === 'done' && <Jumps jumps={item.jumps ?? []} />}
      {/* A check that is done stays reachable, also when the answer to it failed. */}
      {item.status === 'error' && (
        <Jumps jumps={item.jumps && item.jumps.length > 0 ? item.jumps : FALLBACK_JUMPS} />
      )}
      {/* Advertising: last, below all of KaufCheck's own content, never inside a card. */}
      {vin && (
        <VehicleHistoryLink placement="chat_registration" vin={vin} vinSource="registration" />
      )}
    </div>
  );
}

/** Not happy with the answer? The tool of KaufCheck that does it, one tap away. */
function Jumps({ jumps }: { jumps: readonly ChatJump[] }) {
  const safe = jumps.flatMap((jump) => {
    const href = safeHref(jump.href);
    return href ? [{ label: jump.label, href }] : [];
  });
  if (safe.length === 0) return null;
  return (
    <div className="chat-jumps" role="group" aria-label="Selbst weitermachen">
      <span className="chat-jumps__label">Lieber selbst?</span>
      {safe.map((jump) => (
        <Link key={jump.href} to={jump.href} className="chat-jumps__link">
          {jump.label} <ArrowRight aria-hidden size={14} />
        </Link>
      ))}
    </div>
  );
}

/** What screen readers hear: the step while it works, the whole answer once it is done. */
function announcement(last: ChatItem | undefined): string {
  if (last?.role === 'hint') return last.text;
  if (last?.role !== 'assistant') return '';
  if (last.status === 'streaming') {
    const running = last.tools.findLast((step) => step.status === 'started');
    return `${running?.label ?? 'Der Assistent antwortet'} …`;
  }
  return last.status === 'done' ? spokenAnswer(last.text, last.cards, last.jumps ?? []) : '';
}

/** The microphone: before its first use, where the voice goes. */
function SpeechAsk({
  noteId,
  onStart,
  onCancel,
}: {
  noteId: string;
  onStart: () => void;
  onCancel: () => void;
}) {
  const start = useRef<HTMLButtonElement>(null);
  useEffect(() => start.current?.focus(), []);
  return (
    <div className="chat__speech-ask" role="group" aria-labelledby={noteId}>
      <p id={noteId}>{SPEECH_NOTE}</p>
      <div className="chat__speech-ask-actions">
        <button ref={start} type="button" className="btn btn--primary btn--sm" onClick={onStart}>
          <span>Spracheingabe starten</span>
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
          <span>Abbrechen</span>
        </button>
      </div>
    </div>
  );
}

/** The photo button: before the first photo, where it goes. */
function PhotoAsk({
  noteId,
  onChoose,
  onCancel,
}: {
  noteId: string;
  onChoose: () => void;
  onCancel: () => void;
}) {
  const choose = useRef<HTMLButtonElement>(null);
  useEffect(() => choose.current?.focus(), []);
  return (
    <div className="chat__speech-ask" role="group" aria-labelledby={noteId}>
      <p id={noteId}>{PHOTO_NOTE}</p>
      <div className="chat__speech-ask-actions">
        <button ref={choose} type="button" className="btn btn--primary btn--sm" onClick={onChoose}>
          <span>Foto wählen</span>
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
          <span>Abbrechen</span>
        </button>
      </div>
    </div>
  );
}

/**
 * The assistant on the start page: ask anything about finding, checking,
 * paying for and owning a used car; it uses KaufCheck's own functions and
 * shows their results as cards. The conversations stay on this device.
 */
export function ChatPanel({
  chat,
  isMock,
  focusInput,
  again = 0,
  onNewChat,
  legal,
}: {
  chat: Chat;
  isMock: boolean;
  /** Counts up when the input should get the focus, e.g. after „Neuer Chat“. */
  focusInput: number;
  /** Counts up when the Chat tab of the tab bar is tapped while this chat is open. */
  again?: number;
  /** Starts a new chat, as „Neuer Chat“ does. */
  onNewChat?: () => void;
  /** The required links of the page, under the suggestions of an empty chat. */
  legal?: ReactNode;
}) {
  const { id, items, usage, notice, busy, send, showHint, temporary } = chat;
  const [input, setInput] = useState('');
  const [speechAsk, setSpeechAsk] = useState(false);
  /** The photo for the next message, ready to send. */
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [photoAsk, setPhotoAsk] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const photoButton = useRef<HTMLButtonElement>(null);
  const photoNoteId = useId();
  const photoAskId = useId();
  /** The conversation on show: a photo still being made belongs to the one it was chosen in. */
  const shownId = useRef(id);
  useEffect(() => {
    shownId.current = id;
  }, [id]);
  const base = useRef('');
  const inputId = useId();
  const headingId = useId();
  const speechNoteId = useId();
  const speechAskId = useId();
  const lengthId = useId();
  const log = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  useBottomHeight(bottom);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const micButton = useRef<HTMLButtonElement>(null);
  const speech = useSpeech((spoken) =>
    setInput(`${base.current}${base.current && spoken ? ' ' : ''}${spoken}`),
  );
  // The input grows with its text, up to a limit; then it scrolls.
  useLayoutEffect(() => {
    const element = textarea.current;
    if (!element) return;
    element.style.height = 'auto';
    // On a low screen (a phone held sideways) the input leaves room for the conversation.
    const limit = Math.min(MAX_INPUT_HEIGHT, window.innerHeight / 4);
    element.style.height = `${Math.min(element.scrollHeight, Math.max(limit, 44))}px`;
  }, [input]);

  // New content scrolls into view, inside the log only.
  const last = items.at(-1);
  // A conversation restored or opened from the menu is not read out again, and
  // what was typed for the last one goes with it.
  const [quiet, setQuiet] = useState({ id, last: last?.id });
  if (quiet.id !== id) {
    setQuiet({ id, last: last?.id });
    // Deleted in another tab: what was typed here stays.
    if (!notice?.external) {
      setInput('');
      setPhoto(null);
    }
    setSpeechAsk(false);
    setPhotoAsk(false);
    setPhotoError(null);
  }
  const lastLength =
    last?.role === 'assistant' ? last.text.length + last.cards.length + last.tools.length : 0;
  // Finished, the answer gets its jumps or its error line: these scroll into view as well.
  const lastStatus = last?.role === 'assistant' ? last.status : undefined;
  useEffect(() => {
    const element = log.current;
    if (!element) return;
    // Empty: from the top, so the welcome and its question show first on a low screen.
    element.scrollTop = items.length > 0 ? element.scrollHeight : 0;
    // On a low screen the page scrolls instead: it follows to the input, unless the
    // visitor scrolled up to read.
    const page = document.documentElement;
    const atEnd = page.scrollHeight - window.scrollY - window.innerHeight < 160;
    if (items.length > 0 && atEnd && window.matchMedia('(max-height: 520px)').matches)
      window.scrollTo({ top: page.scrollHeight });
  }, [id, items.length, lastLength, lastStatus]);

  /**
   * Where the focus goes when the control that had it disappears: the input.
   * On phones the conversation instead, so no keyboard pops up.
   */
  const focusAfterSend = () => {
    if (touchScreen()) {
      log.current?.focus({ preventScroll: true });
      return;
    }
    textarea.current?.focus({ preventScroll: true });
  };

  // „Neuer Chat“ (after the menu has given the focus back to its button).
  useEffect(() => {
    if (focusInput === 0) return;
    const frame = requestAnimationFrame(focusAfterSend);
    return () => cancelAnimationFrame(frame);
  }, [focusInput]);

  // The Chat tab tapped again, as in a chat app: at the end of the conversation a new one
  // starts; anywhere above it, the conversation scrolls to its end. An empty chat shows its
  // welcome from the top.
  const chooseAgain = useEffectEvent(() => {
    const element = log.current;
    if (!element) return;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth';
    if (items.length === 0) {
      element.scrollTo({ top: 0, behavior });
      return;
    }
    // On a low screen the page scrolls too (as above): the end is the end of both.
    const page = document.documentElement;
    const pageScrolls = window.matchMedia('(max-height: 520px)').matches;
    const logLeft = element.scrollHeight - element.scrollTop - element.clientHeight;
    const pageLeft = pageScrolls ? page.scrollHeight - window.scrollY - window.innerHeight : 0;
    // Not while an answer is coming in, in a temporary chat or with a message typed: these are
    // not kept in the menu, so the tab only shows the end.
    const nothingLost = !busy && !temporary && !input.trim() && !photo && !photoBusy;
    if (logLeft <= AT_END_PX && pageLeft <= AT_END_PX && nothingLost) {
      onNewChat?.();
      // The new chat from its top, with the welcome and its question.
      if (pageScrolls) window.scrollTo({ top: 0 });
      return;
    }
    element.scrollTo({ top: element.scrollHeight, behavior });
    if (pageScrolls) window.scrollTo({ top: page.scrollHeight, behavior });
    // Screen readers follow to the conversation, as after „Neuer Chat“ (after the tap has
    // given the focus to the tab).
    requestAnimationFrame(() => element.focus({ preventScroll: true }));
  });
  // Only when the tab was tapped since, not when the panel comes back with an old count.
  const handledAgain = useRef(again);
  useEffect(() => {
    if (again === handledAgain.current) return;
    handledAgain.current = again;
    chooseAgain();
  }, [again]);

  // Another conversation: the microphone stops listening for the last one.
  const cancelSpeech = speech.cancel;
  useEffect(() => cancelSpeech, [id, cancelSpeech]);

  // Yesterday's count no longer applies.
  const today = usage !== null && germanDay(new Date()) < usage.resetsOn ? usage : null;
  const exhausted = today !== null && today.used >= today.limit;
  // With a photo, its mark goes into the message too.
  const maxChars = CHAT_LIMITS.messageChars - (photo ? PHOTO_NOTE_CHARS : 0);
  const tooLong = input.trim().length > maxChars;

  const sendMessage = (text: string) => {
    send(text);
    focusAfterSend();
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if ((!input.trim() && !photo) || tooLong || busy || exhausted || photoBusy) return;
    if (photo && photoOverLimit) {
      setPhotoError(photoLimitText);
      return;
    }
    // What the browser still hears after sending must not come back into the field.
    speech.cancel();
    send(input, photo ?? undefined);
    setInput('');
    setPhoto(null);
    setPhotoError(null);
    // Sent with the button, which is disabled now: the focus goes on from there.
    if (document.activeElement !== textarea.current) focusAfterSend();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const composing = event.nativeEvent.isComposing || event.keyCode === 229;
    if (event.key === 'Enter' && !event.shiftKey && !composing && !touchScreen()) {
      event.preventDefault();
      submit();
    }
  };

  const startSpeech = () => {
    base.current = input.trim();
    speech.start();
  };

  const toggleSpeech = () => {
    if (speech.listening) {
      speech.stop();
      return;
    }
    if (!readJson(SPEECH_NOTE_KEY, false, isBoolean)) {
      setPhotoAsk(false);
      setSpeechAsk(true);
      return;
    }
    startSpeech();
  };

  const choosePhoto = () => {
    if (photoBusy) return;
    setPhotoError(null);
    if (photoOverLimit) {
      setPhotoError(photoLimitText);
      return;
    }
    if (!readJson(PHOTO_NOTE_KEY, false, isBoolean)) {
      setSpeechAsk(false);
      setPhotoAsk(true);
      return;
    }
    fileInput.current?.click();
  };

  /** The chosen picture, made into a small JPEG here in the browser. */
  const pickPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // The same picture can be chosen again.
    event.target.value = '';
    if (!file) return;
    const forId = id;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const picked = await preparePhoto(file);
      if (shownId.current !== forId) return;
      setPhoto(picked);
      // Now the question to it; on phones without a keyboard popping up unasked.
      if (!touchScreen()) textarea.current?.focus({ preventScroll: true });
    } catch (error) {
      if (shownId.current !== forId) return;
      setPhotoError(
        error instanceof PhotoError
          ? error.message
          : 'Das Foto ließ sich nicht lesen. Versuch es mit einem anderen.',
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = () => {
    setPhoto(null);
    setPhotoError(null);
    photoButton.current?.focus();
  };

  /** Where the guided start ends in the chat: a hint, or the question for suitable models. */
  const onGuide = (action: GuideAction, answers: AdvisorAnswers) => {
    if (action.type === 'ask') sendMessage(advisorQuestion(answers));
    else if (action.type === 'hint') {
      showHint(action.text);
      // The listing goes into the input: there it is, ready for pasting.
      textarea.current?.focus({ preventScroll: true });
    }
  };

  const left = today ? Math.max(0, today.limit - today.used) : null;
  // Only when it matters: few messages left, or none.
  const count = exhausted
    ? `Für heute sind alle ${today.limit} Nachrichten verbraucht; morgen geht es weiter.`
    : today && left !== null && left <= FEW_LEFT
      ? `Heute noch ${left} von ${today.limit} Nachrichten.`
      : null;
  // A photo counts as more than one message.
  const photoOverLimit = left !== null && left < CHAT_PHOTO.units;
  const photoLimitText = `Eine Nachricht mit Foto zählt wie ${CHAT_PHOTO.units} Nachrichten, heute hast du nur noch ${left ?? 0}. Schick deine Frage ohne Foto – morgen geht es wieder mit Foto.`;

  return (
    <section className="chat" aria-labelledby={headingId}>
      <h2 id={headingId} className="visually-hidden">
        {TITLE}
      </h2>
      <div
        className={cn('chat__log', items.length === 0 && 'chat__log--empty')}
        ref={log}
        role="region"
        aria-label="Gesprächsverlauf"
        // Scrollable by keyboard, also when it holds only text.
        tabIndex={0}
      >
        <div className="chat__column">
          {items.length === 0 ? (
            <>
              <Welcome
                exhausted={busy || exhausted}
                temporary={temporary}
                note={isMock ? DEV_NOTE : AI_NOTE}
                onAction={onGuide}
              />
              {legal}
            </>
          ) : (
            temporary && (
              <p className="chat__temporary">
                <MessageCircleDashed aria-hidden size={16} />
                <span>
                  <strong>Temporärer Chat.</strong> {TEMPORARY_NOTE}
                </span>
              </p>
            )
          )}
          {items.map((item) =>
            item.role === 'user' ? (
              <div
                key={item.id}
                className={cn(
                  'chat-message chat-message--user',
                  item.photo && 'chat-message--photo',
                )}
              >
                <p className="visually-hidden">Du:</p>
                {item.photo && (
                  <img className="chat-message__photo" src={item.photo} alt="Dein Foto" />
                )}
                {item.text && (
                  <p
                    className="chat-message__user-text"
                    {...(item.text.length > LONG_MESSAGE
                      ? { tabIndex: 0, role: 'region', 'aria-label': 'Deine Nachricht' }
                      : {})}
                  >
                    {item.text}
                  </p>
                )}
              </div>
            ) : item.role === 'hint' ? (
              <div key={item.id} className="chat-message chat-message--assistant">
                <div className="chat-message__text">
                  <ChatText text={item.text} />
                </div>
              </div>
            ) : item.role === 'local' ? (
              <div key={item.id} className="chat-message chat-message--assistant">
                <ChatCardView card={item.card} busy={busy || exhausted} onSubmit={sendMessage} />
              </div>
            ) : (
              <AssistantMessage
                key={item.id}
                item={item}
                busy={busy || exhausted}
                onSubmit={sendMessage}
              />
            ),
          )}
        </div>
      </div>
      <p className="visually-hidden" role="status">
        {quiet.id === id && last?.id === quiet.last ? (notice?.text ?? '') : announcement(last)}
      </p>

      {/* Over the conversation, which goes on behind it. */}
      <div className="chat__bottom" ref={bottom}>
        {count && <p className="chat__count">{count}</p>}
        {speechAsk && (
          <SpeechAsk
            noteId={speechAskId}
            onStart={() => {
              writeJson(SPEECH_NOTE_KEY, true);
              setSpeechAsk(false);
              startSpeech();
              micButton.current?.focus();
            }}
            onCancel={() => {
              setSpeechAsk(false);
              micButton.current?.focus();
            }}
          />
        )}
        {photoAsk && (
          <PhotoAsk
            noteId={photoAskId}
            onChoose={() => {
              writeJson(PHOTO_NOTE_KEY, true);
              setPhotoAsk(false);
              photoButton.current?.focus();
              fileInput.current?.click();
            }}
            onCancel={() => {
              setPhotoAsk(false);
              photoButton.current?.focus();
            }}
          />
        )}
        {(photo || photoBusy) && (
          <div className="chat__photo">
            {photo ? (
              <img src={photo.thumb} alt="" />
            ) : (
              <span className="chat__photo-wait">
                <Loader2 aria-hidden size={20} className="spin" />
              </span>
            )}
            <span className="chat__photo-text">
              {photo ? 'Foto angehängt' : 'Foto wird vorbereitet …'}
              <small>Zählt wie {CHAT_PHOTO.units} Nachrichten</small>
            </span>
            {photo && (
              <button type="button" className="chat__icon-button" onClick={removePhoto}>
                <X aria-hidden size={18} />
                <span className="visually-hidden">Foto entfernen</span>
              </button>
            )}
          </div>
        )}
        <form className="chat__composer" onSubmit={submit}>
          <label htmlFor={inputId} className="visually-hidden">
            {INPUT_LABEL}
          </label>
          <textarea
            ref={textarea}
            id={inputId}
            className="chat__input"
            rows={1}
            placeholder={PLACEHOLDER}
            aria-describedby={tooLong ? lengthId : undefined}
            aria-invalid={tooLong || undefined}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <div className="chat__actions">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              tabIndex={-1}
              onChange={(event) => void pickPhoto(event)}
            />
            <button
              ref={photoButton}
              type="button"
              className="chat__icon-button"
              aria-describedby={photoNoteId}
              // Not disabled while the photo is made: the focus stays on it.
              aria-disabled={photoBusy || undefined}
              disabled={exhausted}
              onClick={choosePhoto}
            >
              <ImagePlus aria-hidden size={20} />
              <span className="visually-hidden">
                {photo ? 'Anderes Foto wählen' : 'Foto anhängen'}
              </span>
            </button>
            {speech.supported && (
              <button
                ref={micButton}
                type="button"
                className={cn('chat__icon-button', speech.listening && 'is-active')}
                aria-pressed={speech.listening}
                aria-describedby={speechNoteId}
                onClick={toggleSpeech}
              >
                <Mic aria-hidden size={20} />
                <span className="visually-hidden">Spracheingabe</span>
              </button>
            )}
            <button
              type="submit"
              className="chat__icon-button chat__send"
              disabled={busy || exhausted || tooLong || photoBusy || (!input.trim() && !photo)}
            >
              <ArrowUp aria-hidden size={20} />
              <span className="visually-hidden">Senden</span>
            </button>
          </div>
        </form>
        {tooLong && (
          <p id={lengthId} className="chat__speech-error">
            Der Text ist zu lang: höchstens {maxChars.toLocaleString('de-DE')} Zeichen, gerade sind
            es {input.trim().length.toLocaleString('de-DE')}.
          </p>
        )}
        {speech.error && (
          <p className="chat__speech-error" role="alert">
            {speech.error}
          </p>
        )}
        {photoError && (
          <p className="chat__speech-error" role="alert">
            {photoError}
          </p>
        )}
        <p id={photoNoteId} className="visually-hidden">
          {PHOTO_NOTE}
        </p>
        {/* Not a second status: the conversation has that. */}
        <p className="visually-hidden" aria-live="polite">
          {photo ? 'Foto angehängt. Schreib deine Frage dazu, oder schick es so.' : ''}
        </p>
        {speech.supported && (
          <p id={speechNoteId} className="visually-hidden">
            {SPEECH_NOTE}
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * The empty chat in the prerendered page, until the assistant is ready in the
 * browser: nothing jumps when it arrives.
 */
export function ChatPlaceholder({ legal }: { legal?: ReactNode }) {
  return (
    <section className="chat" aria-label={TITLE} aria-busy>
      <div className="chat__log chat__log--empty">
        <div className="chat__column">
          <Welcome disabled />
          {legal}
        </div>
      </div>
      <div className="chat__bottom">
        <div className="chat__composer">
          <textarea
            className="chat__input"
            rows={1}
            placeholder={PLACEHOLDER}
            aria-label={INPUT_LABEL}
            disabled
          />
          <div className="chat__actions">
            <button type="button" className="chat__icon-button" disabled>
              <ImagePlus aria-hidden size={20} />
              <span className="visually-hidden">Foto anhängen</span>
            </button>
            <button type="button" className="chat__icon-button chat__send" disabled>
              <ArrowUp aria-hidden size={20} />
              <span className="visually-hidden">Senden</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
