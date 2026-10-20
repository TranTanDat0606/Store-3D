import { useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  /** decision #9: panel focuses the input on open (cart-drawer focus-in pattern). */
  inputRef?: RefObject<HTMLTextAreaElement | null>;
}

/**
 * Chat input row — rebuilt to `ai-chat.html:537-553` (Plan 5 T4).
 * Logic PRESERVED byte-equivalent to legacy (trimmed-send guard, Enter-without-
 * Shift submit, disabled while streaming); placeholder + send aria-label are
 * screen-verbatim: "Nhập câu hỏi về mô hình 3D..." / "Gửi tin nhắn".
 * Omitted from screen (no handler/data, dead UI): "Đính kèm mã đơn" order-code
 * tag button (ai-chat.html:542) — mock has no order-lookup rule
 * (`server/src/services/aiChatService.ts:296-345`).
 * Disclaimer (ai-chat.html:551-552) rendered verbatim below the form.
 * AC8: send button ≥44px (`size-11`).
 */
export function ChatInput({ onSend, isLoading, inputRef }: ChatInputProps) {
  const [input, setInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed);
    setInput('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="border-t border-border bg-card p-3">
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Nhập câu hỏi về mô hình 3D..."
          aria-label="Nhập câu hỏi về mô hình 3D"
          rows={1}
          className="min-h-[40px] max-h-[120px] flex-1 resize-none rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <Button
          type="submit"
          size="icon"
          disabled={!input.trim() || isLoading}
          aria-label="Gửi tin nhắn"
          title="Gửi tin nhắn"
          className="size-11 shrink-0 rounded-xl"
        >
          {isLoading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
        </Button>
      </form>
      {/* AI disclaimer (screen verbatim) */}
      <p className="pt-2 text-center text-[10px] leading-tight text-muted-foreground">
        Câu trả lời do AI tạo, vui lòng kiểm tra thông tin sản phẩm trên website.
      </p>
    </div>
  );
}
