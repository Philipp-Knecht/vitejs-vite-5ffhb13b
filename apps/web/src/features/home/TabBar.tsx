import {
  Bookmark,
  ClipboardCheck,
  House,
  MessageCircle,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { cn } from '../../lib/format';

interface Tab {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Filled while chosen, as the symbols of an iPhone tab bar (where there is a filled one). */
  fills?: boolean;
  /** Pages further in that belong to the tab: a check belongs to „Prüfen“. */
  inside?: (path: string) => boolean;
}

const CHAT: Tab = { to: '/', label: 'Chat', icon: MessageCircle, fills: true };
/** Without the assistant the start page shows the tools. */
const START: Tab = { to: '/', label: 'Start', icon: House, fills: true };
const TOOLS: Tab[] = [
  { to: '/auto-finden', label: 'Finden', icon: Search },
  {
    to: '/inserat-pruefen',
    label: 'Prüfen',
    icon: ClipboardCheck,
    inside: (path) => path === '/inseratstext' || path.startsWith('/analyse/'),
  },
  {
    to: '/meine-angebote',
    label: 'Gespeichert',
    icon: Bookmark,
    fills: true,
    inside: (path) => path === '/vergleich',
  },
];

/** After a tab was chosen on lifting the finger, the browser's own click does not count. */
const CLICK_AFTER_LIFT_MS = 800;
/** A finger lifted this far above the bar was pulled away: no tab is chosen. */
const LIFT_AWAY_PX = 48;
/** The on-screen keyboard takes at least this much of the screen. */
const KEYBOARD_MIN_PX = 120;

function typing(element: Element | null): boolean {
  if (element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLElement && element.isContentEditable) return true;
  return (
    element instanceof HTMLInputElement &&
    !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'file', 'color', 'image'].includes(
      element.type,
    )
  );
}

/**
 * Whether the on-screen keyboard is up: in an app it covers the tab bar. A field that only has
 * the focus, without a keyboard (a hardware keyboard, a focus set by the page), keeps the bar.
 */
function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const check = () => {
      // The page's own height stays; the part the keyboard leaves free shrinks (zoom aside).
      const covered = document.documentElement.clientHeight - viewport.height * viewport.scale;
      setUp(typing(document.activeElement) && covered > KEYBOARD_MIN_PX);
    };
    viewport.addEventListener('resize', check);
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', check);
    return () => {
      viewport.removeEventListener('resize', check);
      document.removeEventListener('focusin', check);
      document.removeEventListener('focusout', check);
    };
  }, []);
  return up;
}

/**
 * The tab bar at the bottom of the phone, as in iPhone apps since iOS 26: four places in a
 * floating bar of „Liquid Glass“, everything else in the menu. The place you are in sits in a
 * lens; pressed, the lens swells and follows the finger to another tab, and lifting the finger
 * there opens it. Only on narrow screens (style sheet); larger ones have the menu alone.
 */
export function TabBar({
  chat,
  onAgain,
}: {
  chat: boolean;
  /** The current place chosen again; without it, the page goes back to its top. */
  onAgain?: () => void;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const list = useRef<HTMLUListElement>(null);
  const [press, setPress] = useState<{ from: number; at: number } | null>(null);
  const ignoreClickUntil = useRef(0);
  const keyboardUp = useKeyboardUp();

  const tabs = [chat ? CHAT : START, ...TOOLS];
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const current = tabs.findIndex((tab) => tab.to === path || tab.inside?.(path) === true);
  const lens = press?.at ?? current;

  /** The tab under the finger, by its position across the bar. */
  const tabAt = (x: number): number => {
    const box = list.current?.getBoundingClientRect();
    if (!box || box.width === 0) return 0;
    const index = Math.floor(((x - box.left) / box.width) * tabs.length);
    return Math.min(tabs.length - 1, Math.max(0, index));
  };

  /** Already here: back to the top, as a tab does in an app, or what the page does instead. */
  const again = () => {
    if (onAgain) onAgain();
    else window.scrollTo({ top: 0 });
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    // With a modifier key, the link opens as the browser does it (a new tab, a window).
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    // The bar follows the finger until it is lifted, also outside the bar.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Without it, a finger lifted outside the bar ends the press as a cancel would.
    }
    const at = tabAt(event.clientX);
    setPress({ from: at, at });
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!press || !event.isPrimary) return;
    const at = tabAt(event.clientX);
    if (at !== press.at) setPress({ from: press.from, at });
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    if (!press || !event.isPrimary) return;
    setPress(null);
    ignoreClickUntil.current = event.timeStamp + CLICK_AFTER_LIFT_MS;
    // Lifted well above the bar: pulled away, nothing chosen.
    if (event.clientY < event.currentTarget.getBoundingClientRect().top - LIFT_AWAY_PX) return;
    const at = tabAt(event.clientX);
    const tab = tabs[at];
    if (!tab) return;
    // Chosen on lifting the finger, as in an app, also after sliding to another tab; the lens
    // goes straight there instead of back to the old tab first.
    if (tab.to === path) again();
    else void navigate(tab.to);
  };

  return (
    <nav
      className={cn('tab-bar', keyboardUp && 'is-away')}
      aria-label="Hauptbereiche"
      // The finger slides along the bar: no swipe for the menu from here.
      data-no-swipe
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setPress(null)}
      onLostPointerCapture={() => setPress(null)}
      onContextMenu={(event) => {
        // Held before sliding: no link menu (Android), the finger keeps the lens.
        if (press) event.preventDefault();
      }}
    >
      <span
        className={cn('tab-bar__lens', press && 'is-pressed', lens < 0 && 'is-hidden')}
        style={{ '--tab': Math.max(lens, 0) } as CSSProperties}
        aria-hidden
      />
      <ul ref={list} className="tab-bar__tabs">
        {tabs.map((tab, index) => {
          const lit = index === lens;
          return (
            <li key={tab.to}>
              <Link
                to={tab.to}
                className={cn('tab-bar__tab', lit && 'is-lit')}
                aria-current={tab.to === path ? 'page' : index === current ? 'true' : undefined}
                draggable={false}
                onClick={(event) => {
                  if (event.timeStamp < ignoreClickUntil.current) {
                    event.preventDefault();
                  } else if (tab.to === path) {
                    event.preventDefault();
                    again();
                  }
                }}
              >
                <tab.icon
                  aria-hidden
                  size={24}
                  strokeWidth={1.8}
                  fill={lit && tab.fills ? 'currentColor' : 'none'}
                />
                <span className="tab-bar__label">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
