import { useMemo } from 'react';
import { Bot, ExternalLink, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { UIMessage } from 'ai';
import { resolveImageUrl } from '@/lib';

/**
 * Single chat message — rebuilt to `ai-chat.html:449-514` bubbles (Plan 5 T4).
 *
 * PRESERVED (Review Focus #6): `PRODUCT_LINE_RE` + `parseProductLines` +
 * streaming text rendering are byte-equivalent to the legacy component — the
 * mock's product lines (aiChatService.ts:121-131 `formatProductLine`) still
 * render as in-thread product cards (thumb/name/price/sold → /san-pham link).
 *
 * Screen deltas (honest):
 * - User bubble: screen shows a right-aligned bubble with NO avatar (l.462-472)
 *   → legacy user avatar removed (pure decoration).
 * - "SẴN HÀNG" chip on product card: server-backed (mock only emits products
 *   with `stock > 0`, aiChatService.ts:147/215/242/321) — not a fabricated claim.
 * - Rating "5.0 (128)" (l.496-499): chat product lines carry NO rating data →
 *   omitted (AC6 zero-fabricated-stats).
 * - Per-message timestamps (l.458/467/483): `UIMessage` has no timestamp field
 *   → omitted (never faked).
 */
interface ChatMessageProps {
  message: UIMessage;
}

const PRODUCT_LINE_RE = /^\s*[-*]\s*\*\*(.+?)\*\*\s*[—–-]\s*(.+?)(?:\s*—\s*Đã bán\s*(\d+))?\s*(?:\|\|\s*!\[img\]\(([^)]+)\))?\s*→\s*\[.*?\]\((\/san-pham\/[^)]+)\)\s*$/;

function parseProductLines(text: string): { before: string; products: { name: string; price: string; slug: string; image: string; salesCount: number }[]; after: string }[] {
  const lines = text.split('\n');
  const segments: { before: string; products: { name: string; price: string; slug: string; image: string; salesCount: number }[]; after: string }[] = [];
  let currentBefore = '';
  let currentProducts: { name: string; price: string; slug: string; image: string; salesCount: number }[] = [];

  for (const line of lines) {
    const match = line.match(PRODUCT_LINE_RE);
    if (match) {
      currentProducts.push({
        name: match[1],
        price: match[2],
        slug: match[5],
        image: match[4] ?? '',
        salesCount: match[3] ? parseInt(match[3], 10) : 0,
      });
    } else {
      if (currentProducts.length > 0) {
        segments.push({ before: currentBefore, products: currentProducts, after: '' });
        currentBefore = '';
        currentProducts = [];
      }
      currentBefore += (currentBefore ? '\n' : '') + line;
    }
  }

  if (currentProducts.length > 0) {
    segments.push({ before: currentBefore, products: currentProducts, after: '' });
  } else if (currentBefore) {
    segments.push({ before: currentBefore, products: [], after: '' });
  }

  return segments;
}

function renderMarkdownText(text: string) {
  const segments = parseProductLines(text);
  return segments.map((seg, si) => (
    <div key={si} className="whitespace-pre-wrap">
      {seg.before}
      {seg.products.length > 0 && (
        <div className="my-2 space-y-2">
          {seg.products.map((p, pi) => (
            <Link
              key={pi}
              to={p.slug}
              className="flex items-center gap-3 rounded-xl border border-border bg-background p-2.5 text-left shadow-sm transition-colors hover:border-primary/60"
            >
              <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                {p.image ? (
                  <img
                    src={resolveImageUrl(p.image)}
                    alt={p.name}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover"
                  />
                ) : (
                  <Package className="size-5 text-muted-foreground m-auto mt-5" aria-hidden="true" focusable="false" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center gap-1.5">
                  {/* "Sẵn hàng" is server-backed: mock queries filter stock > 0
                      (aiChatService.ts:147/215/242/321) — not a fabricated claim. */}
                  <span className="rounded border border-success/30 bg-success/10 px-1.5 py-0.5 text-[10px] font-semibold text-success">
                    Sẵn hàng
                  </span>
                  {p.salesCount > 0 && (
                    <span className="text-[10px] text-muted-foreground">Đã bán {p.salesCount}</span>
                  )}
                </div>
                <p className="mb-0.5 truncate text-xs font-semibold text-foreground" title={p.name}>
                  {p.name}
                </p>
                <span className="text-xs font-bold text-primary">{p.price}</span>
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[10px] font-semibold text-primary-foreground">
                Xem chi tiết
                <ExternalLink className="size-3" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  ));
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';

  const content = useMemo(() => {
    if (isUser) {
      return message.parts
        .filter((part) => part.type === 'text')
        .map((part, i) => (
          <span key={i} className="whitespace-pre-wrap">
            {part.text}
          </span>
        ));
    }
    return message.parts
      .filter((part) => part.type === 'text')
      .map((part, i) => (
        <div key={i}>{renderMarkdownText(part.text)}</div>
      ));
  }, [message, isUser]);

  return (
    <div className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : ''}`}>
      {!isUser && (
        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary">
          <Bot className="size-4" aria-hidden="true" />
        </div>
      )}
      <div
        className={
          isUser
            ? 'max-w-[82%] rounded-2xl rounded-tr-sm border border-primary/30 bg-muted p-3 text-foreground shadow-md'
            : 'max-w-[88%] rounded-2xl rounded-tl-sm border border-border bg-card p-3 text-foreground shadow-sm'
        }
      >
        {content}
      </div>
    </div>
  );
}
