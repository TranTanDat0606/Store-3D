import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';

function AiChatIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <defs>
        <linearGradient id="ai-bubble-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="currentColor" stopOpacity={0.9} />
          <stop offset="100%" stopColor="currentColor" stopOpacity={0.6} />
        </linearGradient>
      </defs>
      <path
        d="M4 5.5A1.5 1.5 0 015.5 4h13A1.5 1.5 0 0120 5.5v9a1.5 1.5 0 01-1.5 1.5H8l-3.5 3V17H5.5A1.5 1.5 0 014 15.5z"
        fill="url(#ai-bubble-grad)"
        opacity={0.15}
      />
      <path
        d="M4 5.5A1.5 1.5 0 015.5 4h13A1.5 1.5 0 0120 5.5v9a1.5 1.5 0 01-1.5 1.5H8l-3.5 3V17H5.5A1.5 1.5 0 014 15.5z"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path
        d="M15.5 7.5l0.7-1.4 0.7 1.4 1.4 0.7-1.4 0.7-0.7 1.4-0.7-1.4-1.4-0.7z"
        fill="currentColor"
        opacity={0.7}
      />
      <circle cx="9" cy="9" r="1" fill="currentColor" opacity={0.4} />
      <circle cx="12.5" cy="10.5" r="0.7" fill="currentColor" opacity={0.3} />
      <circle cx="10" cy="12.5" r="0.6" fill="currentColor" opacity={0.25} />
    </svg>
  );
}

interface ChatLauncherProps {
  isOpen: boolean;
  onToggle: () => void;
  cartOpen?: boolean;
}

/**
 * Chat launcher FAB — app-owned (the `ai-chat.html` screen shows the panel
 * already open and has NO launcher, survey §1.4). Position/size preserved from
 * legacy (bottom-right 56px ≥44px AC8; shifts to bottom-left when the cart
 * drawer is open — legacy cart-overlap mitigation kept).
 * A11y (decision #9): `aria-expanded` + `aria-controls` → panel id
 * "ai-assistant-card"; the panel restores focus here on minimize/close.
 * While the panel (z-50, opaque) is open it covers this FAB — matching the
 * screen, where no launcher is visible in the open state.
 */
export function ChatLauncher({ isOpen, onToggle, cartOpen }: ChatLauncherProps) {
  return (
    <Button
      onClick={onToggle}
      aria-label={isOpen ? 'Đóng chat' : 'Mở chat'}
      aria-expanded={isOpen}
      aria-controls="ai-assistant-card"
      className={
        "group fixed z-40 size-14 rounded-full shadow-lg shadow-primary/30 transition-all duration-300 hover:scale-105 " +
        (cartOpen
          ? "bottom-6 left-6 sm:bottom-8 sm:left-8"
          : "bottom-6 right-6 sm:bottom-8 sm:right-8")
      }
    >
      <AnimatePresence mode="wait">
        {isOpen ? (
          <motion.div
            key="close"
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: 90, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <X className="size-6" />
          </motion.div>
        ) : (
          <motion.div
            key="chat"
            initial={{ rotate: 90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: -90, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <AiChatIcon className="size-7" />
          </motion.div>
        )}
      </AnimatePresence>
    </Button>
  );
}
