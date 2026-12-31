import type { Joker, Suit } from '@/lib/types';

// Drawn, not typed: some phones show ♥ and ♠ as color emoji, which would disappear
// on a card of the same color. Each shape fills a 10 x 10 box.
const SUIT_PATHS: Record<Suit, string> = {
  hearts: 'M5 9.6 1 5.2A2.6 2.6 0 0 1 5 2a2.6 2.6 0 0 1 4 3.2Z',
  diamonds: 'M5 .2 8.8 5 5 9.8 1.2 5Z',
  spades: 'M5 .4 9 5a2.3 2.3 0 0 1-3.4 2.7L6.6 9.8H3.4L4.4 7.7A2.3 2.3 0 0 1 1 5Z',
  clubs: 'M5 .4A2.2 2.2 0 0 1 6.9 3.8 2.2 2.2 0 1 1 5.7 7.3L6.6 9.8H3.4L4.3 7.3A2.2 2.2 0 1 1 3.1 3.8 2.2 2.2 0 0 1 5 .4Z',
};

const RED: Suit[] = ['hearts', 'diamonds'];
const BLACK: Suit[] = ['spades', 'clubs'];

// The suits a Joker matches for Single Color, so that color is not the only difference.
const JOKER_FACES: Record<Joker, { top: Suit[]; bottom: Suit[]; background: string }> = {
  'red-joker': { top: RED, bottom: RED, background: 'bg-rose-700' },
  'black-joker': { top: BLACK, bottom: BLACK, background: 'bg-slate-950' },
  'red-black-joker': { top: RED, bottom: BLACK, background: 'bg-[linear-gradient(to_bottom_right,var(--color-rose-700)_50%,var(--color-slate-950)_50%)]' },
};

const suits = (names: Suit[], x: number, y: number) =>
  names.map((name, i) => <path key={name} d={SUIT_PATHS[name]} transform={`translate(${x + i * 12} ${y})`} />);

const STAR = 'm20 14 2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.8 5.4-.7Z';

// Fills the card at any size. Compact is for cards about 40px wide: the same
// background, suits and star, without the word, which would be too small to read.
export default function JokerFace({ joker, compact = false }: { joker: Joker; compact?: boolean }) {
  const { top, bottom, background } = JOKER_FACES[joker];
  if (compact) {
    // Three drawings of the same width, so that they spread out on a taller card.
    return (
      <div aria-hidden="true" className={`absolute inset-0 ${background}`}>
        {([
          ['xMidYMin', suits(top, 3, 3)],
          ['xMidYMid', <path key="star" fill="#fcd34d" transform="translate(0 -2)" d={STAR} />],
          ['xMidYMax', suits(bottom, 15, 27)],
        ] as const).map(([position, shapes]) => (
          <svg key={position} viewBox="0 0 40 40" preserveAspectRatio={`${position} meet`} className="absolute inset-0 h-full w-full" fill="white">{shapes}</svg>
        ))}
      </div>
    );
  }
  return (
    <div aria-hidden="true" className={`absolute inset-0 ${background}`}>
      <svg viewBox="0 0 40 52" className="h-full w-full" fill="white">
        {suits(top, 3, 3)}
        <path fill="#fcd34d" d={STAR} />
        <text x="20" y="37" textAnchor="middle" textLength="33" lengthAdjust="spacingAndGlyphs" fontSize="9.5" fontWeight="800">JOKER</text>
        {suits(bottom, 15, 39.5)}
      </svg>
    </div>
  );
}
