import { Scale, Search } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useConfig, useHydratedConfig, useMe } from '../api/queries';
import { OfflineBanner, OfflineChecksNav } from '../components/layout/Layout';
import { ChatBoundary } from '../features/chat/ChatBoundary';
import { ChatPanel, ChatPlaceholder } from '../features/chat/ChatPanel';
import { deleteChat, keepTemporaryChat } from '../features/chat/chat-store';
import { useChat } from '../features/chat/use-chat';
import { HomeBar } from '../features/home/HomeBar';
import { HomeDrawer } from '../features/home/HomeDrawer';
import { LegalBar } from '../features/home/LegalBar';
import { TabBar } from '../features/home/TabBar';
import { track } from '../lib/analytics';
import { useOfflineChecks, useOnline } from '../lib/offline';
import { useHydrated } from '../lib/use-hydrated';
import { STATIC_PAGE_META } from '../seo/pages';
import { usePageMeta } from '../seo/use-page-meta';

/** What the menu of another page asks the start page to show. */
export interface StartRequest {
  openChat?: string;
  newChat?: true;
}

/**
 * The start page is the assistant, laid out like a chat app: a bar with the
 * menu, the conversation filling the screen and the input at the bottom –
 * nothing to scroll. Everything else is in the menu or one question away.
 */
export function LandingPage() {
  const meta = STATIC_PAGE_META['/'];
  usePageMeta(meta ?? { title: 'KaufCheck', description: '' });
  const config = useHydratedConfig();
  const chatConfig = config?.features.chat ?? null;
  // The prerendered page shows an empty chat until the configuration says more: nothing jumps.
  const hydrated = useHydrated();
  const configQuery = useConfig();
  // Offline without a saved configuration the request waits: the tools show instead.
  const chatPending = !hydrated || (configQuery.isPending && configQuery.fetchStatus !== 'paused');
  const withChat = chatPending || chatConfig !== null;
  const me = useMe();
  const online = useOnline();
  const chat = useChat(me.data?.plan ?? null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusInput, setFocusInput] = useState(0);
  const [chatAgain, setChatAgain] = useState(0);
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  const offlineChecks = useOfflineChecks(hydrated);
  const chatReady = hydrated && chatConfig !== null && !chatPending;

  useEffect(() => track('landing_page_view'), []);

  // A chat chosen, or a new one asked for, in the menu of another page: opened here, and
  // announced as here. The request is cleared, so that a reload does not repeat it. (After
  // useChat's own effects, not in a layout effect: those would see a stale conversation.)
  const navigate = useNavigate();
  const request = (useLocation().state as StartRequest | null) ?? null;
  const openChatId = request?.openChat ?? null;
  const wantsNewChat = request?.newChat === true;
  const { open: openChat, reset: resetChat } = chat;
  useEffect(() => {
    if (!openChatId && !wantsNewChat) return;
    if (openChatId) openChat(openChatId);
    else resetChat();
    void navigate('/', { replace: true });
  }, [openChatId, wantsNewChat, openChat, resetChat, navigate]);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const newChat = () => {
    chat.reset();
    setFocusInput((count) => count + 1);
  };

  return (
    <div className="home">
      <HomeBar
        menuId={menuId}
        menuOpen={menuOpen}
        menuButton={menuButton}
        onMenu={() => setMenuOpen(true)}
        onNewChat={chatReady && chat.items.length > 0 ? newChat : null}
        temporary={
          chatReady && chat.items.length === 0
            ? { on: chat.temporary, onToggle: () => chat.setTemporary(!chat.temporary) }
            : null
        }
      />
      <main id="inhalt" className="home__main" tabIndex={-1}>
        <OfflineBanner online={online} />
        {!online && <OfflineChecksNav checks={offlineChecks} />}
        <h1 className={withChat ? 'visually-hidden' : 'home__title'}>
          KaufCheck: Gebrauchtwagen finden, prüfen und durchrechnen
        </h1>
        {chatPending ? (
          <ChatPlaceholder legal={<LegalBar />} />
        ) : chatConfig ? (
          <ChatBoundary
            onFailed={() => {
              deleteChat(chat.id);
              // A temporary chat that broke the page does not come back from memory either.
              if (chat.temporary) keepTemporaryChat(null);
            }}
            onRetry={chat.reset}
            legal={<LegalBar />}
          >
            <ChatPanel
              chat={chat}
              isMock={chatConfig.isMock}
              focusInput={focusInput}
              again={chatAgain}
              onNewChat={newChat}
              legal={<LegalBar />}
            />
          </ChatBoundary>
        ) : (
          <div className="home__start">
            <Link to="/auto-finden" className="btn btn--primary btn--lg">
              <Search aria-hidden size={20} />
              <span>Auto finden</span>
            </Link>
            <Link to="/inserat-pruefen" className="btn btn--secondary btn--lg">
              <Scale aria-hidden size={20} />
              <span>Inserat prüfen</span>
            </Link>
          </div>
        )}
      </main>
      {/* With the assistant, they are in its empty chat (and always in the menu). */}
      {!withChat && <LegalBar />}
      <TabBar
        chat={withChat}
        onAgain={chatReady ? () => setChatAgain((count) => count + 1) : undefined}
      />
      <HomeDrawer
        id={menuId}
        open={menuOpen}
        onOpen={openMenu}
        onClose={closeMenu}
        returnFocus={menuButton}
        currentChatId={chatReady ? chat.id : null}
        onOpenChat={chatReady ? chat.open : null}
        onNewChat={chatReady ? newChat : null}
        offlineChecks={offlineChecks}
      />
    </div>
  );
}
