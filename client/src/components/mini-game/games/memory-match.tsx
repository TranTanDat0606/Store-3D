import { useCallback, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib'
import { GameHud } from './game-hud'
import { useCountdown } from './use-countdown'
import type { GameComponentProps } from './types'

const EMOJIS = ['🎁', '💎', '🚀', '🎨', '🦾', '🔥', '⭐', '🎯']

interface Card {
  id: number
  emoji: string
  flipped: boolean
  matched: boolean
}

function buildDeck(): Card[] {
  const deck = [...EMOJIS, ...EMOJIS].map((emoji, id) => ({ id, emoji, flipped: false, matched: false }))
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

/** Memory Match: flip two cards per turn, match all 8 pairs before time runs out. */
export function MemoryMatch({ config, onGameEnd }: GameComponentProps) {
  const [cards, setCards] = useState<Card[]>(() => buildDeck())
  const [score, setScore] = useState(0)
  const [busy, setBusy] = useState(false)
  const flippedRef = useRef<number[]>([])
  const finishedRef = useRef(false)
  const scoreRef = useRef(0)

  const finish = useCallback(
    (finalScore: number, meta?: Record<string, number>) => {
      if (finishedRef.current) return
      finishedRef.current = true
      onGameEnd(finalScore, meta)
    },
    [onGameEnd],
  )

  const left = useCountdown(config.durationSeconds, () => {
    finish(scoreRef.current, { pairs: Math.floor(scoreRef.current / 10) })
  })

  const pairsMatched = useMemo(() => cards.filter((c) => c.matched).length / 2, [cards])

  const flip = (id: number) => {
    if (busy || finishedRef.current) return
    const card = cards.find((c) => c.id === id)
    if (!card || card.flipped || card.matched) return

    const next = cards.map((c) => (c.id === id ? { ...c, flipped: true } : c))
    setCards(next)
    const open = [...flippedRef.current, id]
    flippedRef.current = open

    if (open.length < 2) return

    const [firstId, secondId] = open
    const first = next.find((c) => c.id === firstId)
    const second = next.find((c) => c.id === secondId)
    if (first && second && first.emoji === second.emoji) {
      flippedRef.current = []
      const matched = next.map((c) =>
        c.id === firstId || c.id === secondId ? { ...c, matched: true, flipped: true } : c,
      )
      const nextScore = scoreRef.current + 10
      scoreRef.current = nextScore
      setScore(nextScore)
      setCards(matched)
      if (matched.every((c) => c.matched)) {
        const bonus = Math.min(120, Math.round(left * 1.5))
        finish(Math.min(config.maxScore, nextScore + bonus), { pairs: 8, timeLeft: left })
      }
      return
    }

    setBusy(true)
    window.setTimeout(() => {
      setCards((current) =>
        current.map((c) => (open.includes(c.id) && !c.matched ? { ...c, flipped: false } : c)),
      )
      flippedRef.current = []
      setBusy(false)
    }, 650)
  }

  return (
    <div className="w-full">
      <GameHud left={left} total={config.durationSeconds} score={score} round={`${pairsMatched}/8 cặp`} />
      <div className="mx-auto grid max-w-md grid-cols-4 gap-2 sm:gap-3">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => flip(card.id)}
            disabled={busy || card.matched}
            aria-label={card.flipped || card.matched ? `Thẻ ${card.emoji}` : 'Thẻ úp'}
            className={cn(
              'flex aspect-square items-center justify-center rounded-xl border text-2xl transition-all sm:text-3xl',
              card.matched
                ? 'border-emerald-400/60 bg-emerald-50 opacity-70'
                : card.flipped
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-muted hover:border-primary/60 hover:bg-muted/70',
            )}
          >
            {card.flipped || card.matched ? card.emoji : <span className="text-base text-muted-foreground">?</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
