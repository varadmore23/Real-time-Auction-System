import React from 'react';
import { money } from '../utils/format';

const DIGITS = [...'0123456789'];

/** An amount whose digits roll to their new value, like the board in a saleroom. */
export default function Price({ value, className = '' }) {
  const characters = [...money(value)];
  return (
    <span className={`reels ${className}`}>
      <span className="visually-hidden">{money(value)}</span>
      {characters.map((character, i) => {
        // Counted from the right, so the units stay the units when the number gets longer
        const place = characters.length - i;
        const digit = DIGITS.indexOf(character);
        return digit < 0 ? <span key={`c${place}`} aria-hidden>{character}</span> : (
          <span key={`d${place}`} className="reels__window" aria-hidden>
            <span className="reels__reel" style={{ transform: `translateY(-${digit}em)` }}>
              {DIGITS.map((d) => <span key={d}>{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}
