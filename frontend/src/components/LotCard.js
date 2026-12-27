import React, { memo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useOpenLot } from '../hooks/useOpenLot';
import { useTimeLeft } from '../utils/clock';
import { ago, duration, plural } from '../utils/format';
import Paddle from './Paddle';
import Picture from './Picture';
import Price from './Price';

function TimeLeft({ auction }) {
  const timeLeft = useTimeLeft(auction.endTime, auction.status === 'ACTIVE');
  if (auction.status === 'ENDED') return <span className="lot__time">{auction.winnerId ? 'Sold' : 'Unsold'} {ago(auction.endTime)}</span>;
  if (timeLeft <= 0) return <span className="lot__time">Closing…</span>;
  const urgency = timeLeft < 60000 ? 'lot__time--last' : timeLeft < 10 * 60000 ? 'lot__time--soon' : '';
  return <span className={`lot__time ${urgency}`}>{duration(timeLeft)}</span>;
}

/** A lot in the catalogue. Flashes, and shows whose paddle it was, when somebody bids. */
function LotCard({ auction }) {
  const picture = useRef(null);
  const openLot = useOpenLot();
  const path = `/auctions/${auction.id}`;
  const { lastBid } = auction;
  return (
    <Link
      to={path}
      className={`lot ${auction.status === 'ENDED' ? 'lot--ended' : ''} ${lastBid ? 'lot--struck' : ''}`}
      onClick={(event) => openLot(event, path, picture.current)}
    >
      <div className="lot__image" ref={picture}>
        <Picture src={auction.imageUrl} alt="" />
        <TimeLeft auction={auction} />
        <AnimatePresence>
          {lastBid && auction.status === 'ACTIVE' && (
            <motion.div
              key={lastBid.id} className="lot__bidder"
              initial={{ y: 90 }} animate={{ y: 0 }} exit={{ y: 90, transition: { duration: 0.2 } }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}
            >
              <Paddle id={lastBid.bidderId} tone="leader" size={44} label={`Latest bid by ${lastBid.bidderName}`} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <h3 className="lot__title">{auction.title}</h3>
      <div className="lot__line">
        <Price className="lot__price" value={auction.currentPrice} />
        <span className="lot__bids">{auction.bidCount ? plural(auction.bidCount, 'bid') : 'No bids yet'}</span>
      </div>
    </Link>
  );
}

export default memo(LotCard);
