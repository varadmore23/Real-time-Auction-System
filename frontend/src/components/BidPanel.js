import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { auctions as api } from '../services/api';
import { useAccount } from '../context/Account';
import { useAuth } from '../context/Auth';
import { useTimeLeft } from '../utils/clock';
import { money } from '../utils/format';

const MAX_RAISE = 1000; // the backend's limit for one bid
const RAISES = [50, 100, 500, 1000];
const SETTLE_MS = 700;

/** True for a moment after the price changes, so nobody buys at an amount that slid under their finger. */
function useJustMoved(price) {
  const [moved, setMoved] = useState(false);
  const last = useRef(price);
  useEffect(() => {
    if (last.current === price) return undefined;
    last.current = price;
    setMoved(true);
    const timer = setTimeout(() => setMoved(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [price]);
  return moved;
}

const Note = ({ children, problem }) => (
  <p className={`bid__note ${problem ? 'bid__note--problem' : ''}`} role={problem ? 'alert' : undefined}>{children}</p>
);

export default function BidPanel({ auction, bids }) {
  const { user, ready, isAdmin } = useAuth();
  const { balance, held, loaded, refresh } = useAccount();
  const location = useLocation();
  const [raise, setRaise] = useState(100); // kept as a raise, so a new price never resets the choice
  const [typed, setTyped] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const price = Number(auction.currentPrice);
  const moved = useJustMoved(price);
  const timeLeft = useTimeLeft(auction.endTime, auction.status === 'ACTIVE');

  useEffect(() => setProblem(null), [price, raise]);

  if (auction.status !== 'ACTIVE' || timeLeft <= 0) {
    if (auction.status !== 'ENDED' || !auction.winnerId) return null;
    return (
      <div className="bid">
        <Note>
          {auction.winnerId === user?.id ? 'Yours. The amount was paid from your wallet.' : `${auction.winnerName} bought this lot.`}
        </Note>
      </div>
    );
  }
  if (auction.isFlagged && !auction.sellerVerified) {
    return <div className="bid"><Note problem>Bidding is paused: this lot was flagged and its seller is not verified.</Note></div>;
  }
  if (!user) {
    return (
      <div className="bid">
        <Link className="cta" to="/login" state={{ from: location.pathname }} style={ready ? undefined : { visibility: 'hidden' }}>Sign in to bid</Link>
      </div>
    );
  }
  if (isAdmin) return <div className="bid"><Note>Admins run the room, so they can't bid.</Note></div>;
  if (user.id === auction.sellerId) return <div className="bid"><Note>This is your lot. You'll be paid when it sells.</Note></div>;

  const leading = bids?.[0]?.bidderId === user.id;
  const amount = Math.round((price + raise) * 100) / 100;
  const available = Math.max(0, balance - held + (leading ? Number(bids[0].amount) : 0));
  const short = loaded && amount > available;

  const choose = (value) => {
    setTyped(null);
    setRaise(value);
  };
  const commitTyped = () => {
    if (typed === null) return;
    const wanted = Number(typed.replace(/[^\d.]/g, '')) - price;
    if (wanted > MAX_RAISE) setProblem(`One bid can raise the price by ${money(MAX_RAISE)} at most.`);
    choose(Math.min(MAX_RAISE, Math.max(1, Math.round(wanted * 100) / 100 || 1)));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (typed !== null) {
      commitTyped(); // show the amount on the button first; the next press places it
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await api.bid(auction.id, amount);
      refresh();
    } catch (error) {
      setProblem(error.message);
    }
    setBusy(false);
  };

  return (
    <form className="bid" onSubmit={submit}>
      <div className="bid__chips" role="group" aria-label="Raise the price by">
        {RAISES.map((value) => (
          <button key={value} type="button" className="bid__chip" aria-pressed={raise === value} onClick={() => choose(value)}>
            +{money(value)}
          </button>
        ))}
      </div>
      <div className="bid__fine">
        <input
          type="range" min="10" max={MAX_RAISE} step="10" value={raise} aria-label="Raise"
          aria-valuetext={`${money(amount)}, ${money(raise)} above the current price`}
          onChange={(event) => choose(Number(event.target.value))}
        />
        <label className="bid__amount">
          <span aria-hidden>₹</span>
          <input
            aria-label="Your bid in rupees" inputMode="decimal"
            value={typed ?? money(amount).slice(1)}
            onChange={(event) => setTyped(event.target.value)} onBlur={commitTyped}
          />
        </label>
      </div>
      <button className="cta" type="submit" disabled={busy || moved || short}>
        {busy ? 'Placing your bid…' : `Bid ${money(amount)}`}
      </button>
      {problem && <Note problem>{problem}</Note>}
      {!problem && short && (
        <Note problem>You have {money(available)} free to bid. <Link to="/wallet">Add funds</Link></Note>
      )}
      {!problem && !short && (
        <Note>{leading ? "You're in front. " : ''}{loaded ? `${money(available)} free to bid.` : ''}</Note>
      )}
    </form>
  );
}
