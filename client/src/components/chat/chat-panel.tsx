import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Minus, Plus, X, Zap } from 'lucide-react';
import { useChat } from '@/hooks/useChat';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { ChatMessage } from './chat-message';
import { ChatInput } from './chat-input';
import { Button } from '@/components/ui/button';

/**
 * AI chat panel — rebuilt to `.stitch/designs/ai-chat.html` (Plan 5 T4).
 *
 * Panel geometry per screen (ai-chat.html:411): `fixed bottom-6 right-7 z-50
 * w-[385px] max-w-[calc(100vw-32px)] h-[585px] rounded-2xl` + scrim
 * (ai-chat.html:406 `bg-background/35`). Mobile treatment comes from the same
 * screen: `max-w-[calc(100vw-32px)]` = full width minus 16px margins; height
 * additionally capped with `max-h-[calc(100dvh-48px)]` so the fixed 585px card
 * never exceeds short/small viewports (fit guarantee for AC8 @390).
 *
 * PRESERVED logic (C5 — `hooks/useChat.ts` file is NEVER touched; this UI
 * consumes it identically to the legacy panel): `sendMessage` payload shape
 * (user message with text part), streaming status (`submitted`/`streaming`),
 * autoscroll-on-messages, error strip, localStorage history via the hook,
 * clearChat. Payload/stream/history behavior is byte-equivalent; only the
 * visual layer + a11y changed.
 *
 * A11y (decision #9): `role="dialog"` + `aria-modal="true"` +
 * `aria-labelledby` → header `<h2>`; focus moves into the panel on open
 * (input, fallback first focusable — cart-drawer T7 pattern), Tab/Shift+Tab
 * is TRAPPED inside the panel (same zero-dep `FOCUSABLE_SELECTOR` loop as
 * `components/cart/cart-drawer.tsx:24-27`), Escape minimizes and focus
 * RETURNS to the launcher button that opened it (triggerRef cleanup).
 * Message list = `role="log" aria-live="polite"`.
 *
 * Quick replies — decision #3 (server-cited mock honesty): see QUICK_REPLIES.
 *
 * Honest omissions (screen elements with no handler/data — never rendered):
 * - "Đính kèm mã đơn" order-code tag button (ai-chat.html:542): the mock has
 *   NO order-lookup rule (`server/src/services/aiChatService.ts:296-345`) and
 *   no order-code field exists client-side → dead UI → omitted.
 * - Per-message timestamps (ai-chat.html:458/467/483): `UIMessage` carries no
 *   timestamp field → cannot render real times → omitted (never faked).
 * - Product-card rating "5.0 (128)" (ai-chat.html:496-499): chat product lines
 *   (formatProductLine, aiChatService.ts:121-131) carry name/price/image/slug
 *   only → rating/count would be fabricated (AC6) → omitted.
 * - "Sẵn hàng" chip IS rendered: mock ONLY emits products with `stock > 0`
 *   (filters at aiChatService.ts:147/215/242/321) — server-backed, not a claim.
 *
 * Design deltas (reported):
 * - Design shows both "Thu nhỏ" and "Đóng cửa sổ" buttons; in this app both
 *   minimize the panel (hide + keep session/history for reopen) — the app has
 *   no session-destroy semantics and destroying history on close would break
 *   the preserved localStorage feature. Both buttons are wired (no dead UI).
 * - Extra app-owned header button "Cuộc trò chuyện mới" (legacy functionality
 *   preservation: `clearChat`) — not on screen, kept because it is a real
 *   handler (only renders when history exists).
 * - Launcher FAB is app-owned (screen has none, survey §1.4); the opaque panel
 *   (z-50) covers it while open — matching the screen — and focus returns to
 *   it on close.
 * - Thread divider uses the REAL clock ("Hôm nay, HH:MM") instead of the
 *   mock's static "14:32" (client-derived presentation, honest).
 */

/** AC9 (#9): minimal focus-trap selector — same zero-dep technique as cart-drawer. */
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Quick replies — decision #3: ONLY chips the mock provider genuinely answers
 * (server: `server/src/services/aiChatService.ts`, provider default `mock`).
 *
 * KEPT (intent honored by mock → real product data echoed):
 * - "Giá thấp nhất" → sends "Giá thấp" → SORT_PATTERNS 'giá thấp' (l.46) →
 *   searchProductsSorted (l.199) → real product lines (l.224-225).
 * - "Giá cao nhất" → sends "Giá cao" → SORT_PATTERNS 'giá cao' (l.47) →
 *   searchProductsSorted.
 * - "Bán chạy nhất" → sends "Sản phẩm bán chạy nhất" → SALES_SORT_KEYWORDS
 *   'bán chạy' (l.54) → searchProductsBySales aggregation (l.228).
 * - "Bán ít nhất" → sends "Sản phẩm bán ít nhất" → SALES_SORT_KEYWORDS
 *   'bán ít' (l.54, least-sales branch l.305) → searchProductsBySales.
 * - "Hỗ trợ / Liên hệ" → client navigation to /lien-he (no mock promise at
 *   all — a real route; legacy behavior preserved).
 *
 * DROPPED (design chips ai-chat.html:515-535 whose intent the mock CANNOT
 * honor — generateMockResponse (l.296-345) has no gift/order/policy/material
 * rule; all four fall through to the generic deflection at l.343):
 * - "Gợi ý quà tặng" (gift intent) → generic fallback, no gift logic.
 * - "Theo dõi đơn hàng" (order-status intent) → no order lookup anywhere in
 *   the mock (orders are never queried by generateMockResponse).
 * - "Chính sách đổi trả" (policy intent) → no policy knowledge in mock.
 * - "Tư vấn vật liệu in" (material intent) → no material rule; mock answers
 *   with the generic "Mình là trợ lý AI của Store3D…" deflection (l.343) that
 *   does not address materials. (Survey §6.3 had recommended keeping it;
 *   decision #3's "only genuinely handled" rule governs — logged here.)
 */
const QUICK_REPLIES: { label: string; query: string }[] = [
  { label: 'Giá thấp nhất', query: 'Giá thấp' },
  { label: 'Giá cao nhất', query: 'Giá cao' },
  { label: 'Bán chạy nhất', query: 'Sản phẩm bán chạy nhất' },
  { label: 'Bán ít nhất', query: 'Sản phẩm bán ít nhất' },
];

interface ChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChatPanel({ isOpen, onClose }: ChatPanelProps) {
  const { messages, sendMessage, status, error, clearChat } = useChat();
  const { settings } = usePublicSettings();
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  /** decision #9: element that opened the panel (launcher) — focus returns here. */
  const triggerRef = useRef<HTMLElement | null>(null);
  const [timeLabel, setTimeLabel] = useState('');

  // Design divider "Hôm nay, 14:32" (ai-chat.html:444-447) → real clock time.
  useEffect(() => {
    if (isOpen) {
      setTimeLabel(
        new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false }),
      );
    }
  }, [isOpen]);

  // PRESERVED autoscroll behavior (legacy panel): scroll to bottom on messages change.
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // decision #9: focus-in on open, focus trap while open, Escape → minimize,
  // focus restore to launcher on close (mirror of cart-drawer T7 pattern).
  useEffect(() => {
    if (!isOpen) return;
    triggerRef.current = (document.activeElement as HTMLElement) ?? null;
    const focusFirst = () => {
      const target =
        inputRef.current ??
        panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ??
        null;
      target?.focus();
    };
    focusFirst();
    const rafId = requestAnimationFrame(focusFirst);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0,
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !panel.contains(active)) {
        e.preventDefault();
        first.focus();
        return;
      }
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(rafId);
      // decision #9: return focus to the launcher button that opened the panel.
      if (triggerRef.current?.isConnected) triggerRef.current.focus();
      triggerRef.current = null;
    };
  }, [isOpen, onClose]);

  const handleSend = (text: string) => {
    // PRESERVED payload shape (byte-equivalent to legacy panel).
    sendMessage({ role: 'user', parts: [{ type: 'text', text }] });
  };

  const handleNewChat = () => {
    clearChat();
  };

  const isStreaming = status === 'streaming' || status === 'submitted';

  // §5 settings mapping: subtitle = "Hỗ trợ tư vấn mô hình 3D" + hours suffix
  // ONLY when `settings.supportHours` set (hide-on-absent; live DB = {} → hidden).
  const supportHours = settings.supportHours?.trim();
  const subtitle = `Hỗ trợ tư vấn mô hình 3D${supportHours ? ` (${supportHours})` : ''}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Design scrim (ai-chat.html:406): bg-background/35; desktop stays
              pointer-events-none per screen, mobile keeps legacy tap-to-close. */}
          <motion.div
            key="chat-overlay"
            className="fixed inset-0 z-40 bg-background/35 sm:pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            key="chat-panel"
            ref={panelRef}
            id="ai-assistant-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chat-panel-title"
            className="fixed bottom-6 left-4 right-4 z-50 flex h-[585px] max-h-[calc(100dvh-48px)] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-border bg-card/95 shadow-2xl backdrop-blur-xl ring-1 ring-primary/20 sm:left-auto sm:right-7 sm:w-[385px]"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          >
            {/* Header: AI badge + online dot + settings-driven subtitle + actions */}
            <div className="flex select-none items-center justify-between gap-2 border-b border-border bg-card px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-muted text-primary shadow-inner">
                  <Bot className="size-5" aria-hidden="true" focusable="false" />
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-card bg-success shadow-sm"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 id="chat-panel-title" className="truncate text-sm font-bold text-foreground">
                      Trợ lý STORE 3D
                    </h2>
                    <span className="shrink-0 rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                      AI
                    </span>
                  </div>
                  <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-success" />
                    <span className="truncate">{subtitle}</span>
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                {messages.length > 0 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleNewChat}
                    aria-label="Cuộc trò chuyện mới"
                    title="Cuộc trò chuyện mới"
                    className="-mr-1 flex size-11 rounded-lg text-muted-foreground hover:bg-muted hover:text-primary"
                  >
                    <Plus className="size-4" aria-hidden="true" focusable="false" />
                  </Button>
                )}
                {/* AC8: ≥44px hit target (screen shows 28px boxes; touch-target rule wins) */}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Thu nhỏ"
                  title="Thu nhỏ"
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                >
                  <Minus className="size-4" aria-hidden="true" focusable="false" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng cửa sổ"
                  title="Đóng cửa sổ"
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                >
                  <X className="size-4" aria-hidden="true" focusable="false" />
                </button>
              </div>
            </div>

            {/* Message thread (role=log per decision #9) */}
            <div
              ref={scrollRef}
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
              className="scroll-slim flex-1 space-y-4 overflow-y-auto p-4 text-xs"
            >
              {/* Timestamp divider (real clock) */}
              {timeLabel && (
                <div className="my-1 flex items-center justify-center">
                  <span className="rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-[10px] text-muted-foreground">
                    Hôm nay, {timeLabel}
                  </span>
                </div>
              )}

              {/* Welcome message (screen verbatim) — fresh thread only: it is not a
                  server message, so it can never live in persisted history. */}
              {messages.length === 0 && (
                <div className="flex items-start gap-2.5">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary">
                    <Bot className="size-4" aria-hidden="true" focusable="false" />
                  </div>
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-border bg-card p-3 text-foreground shadow-sm">
                    <p className="leading-relaxed">
                      Xin chào! Mình là trợ lý AI của{' '}
                      <strong className="font-semibold text-primary">STORE 3D</strong>. Mình có thể
                      hỗ trợ bạn tư vấn vật liệu Resin 8K/PLA, tra cứu kích thước mô hình hoặc kiểm
                      tra đơn hàng.
                    </p>
                  </div>
                </div>
              )}

              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}

              {error && (
                <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2 text-center text-xs text-destructive">
                  Đã có lỗi xảy ra. Vui lòng thử lại.
                </div>
              )}

              {/* Quick replies (screen label verbatim; chip set filtered per decision #3) */}
              <div className="pt-1">
                <p className="mb-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Zap aria-hidden="true" className="size-3 text-primary" />
                  <span>Gợi ý câu hỏi nhanh:</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REPLIES.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => handleSend(opt.query)}
                      disabled={isStreaming}
                      className="min-h-11 cursor-pointer rounded-full border border-primary/30 bg-muted px-3 py-1 text-[11px] text-primary transition-all hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/lien-he');
                    }}
                    disabled={isStreaming}
                    className="min-h-11 cursor-pointer rounded-full border border-primary/30 bg-muted px-3 py-1 text-[11px] text-primary transition-all hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Hỗ trợ / Liên hệ
                  </button>
                </div>
              </div>
            </div>

            {/* Input + disclaimer (screen verbatim) */}
            <ChatInput onSend={handleSend} isLoading={isStreaming} inputRef={inputRef} />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
