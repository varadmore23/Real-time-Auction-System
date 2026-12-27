import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { App, Button, Skeleton } from 'antd';
import { ArrowLeftOutlined, FlagOutlined, ShareAltOutlined } from '@ant-design/icons';
import { admin } from '../services/api';
import { useAuth } from '../context/Auth';
import { useAuction } from '../hooks/useAuction';
import { ago, dateTime, money, plural, timeOf } from '../utils/format';
import BidPanel from '../components/BidPanel';
import Call from '../components/Call';
import Empty, { Problem } from '../components/Empty';
import Paddle, { Person } from '../components/Paddle';
import Picture from '../components/Picture';
import Price from '../components/Price';
import ReportDialog from '../components/ReportDialog';
import Room from '../components/Room';
import StepChart from '../components/StepChart';
import Verified from '../components/Verified';

function Ledger({ bids, userId }) {
  return (
    <ol className="ledger" aria-label="Bids, highest first">
      <AnimatePresence initial={false}>
        {bids.map((bid, i) => (
          <motion.li key={bid.id} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
            <div className="ledger__row">
              <Paddle id={bid.bidderId} size={36} handle={false} tone={i ? 'baize' : 'leader'} />
              <div className="ledger__who">
                <div>{bid.bidderId === userId ? 'You' : bid.bidderName}</div>
                <span className="ledger__when" title={dateTime(bid.timestamp)}>{timeOf(bid.timestamp)}</span>
              </div>
              <span className="ledger__amount">{money(bid.amount)}</span>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

export default function AuctionDetail() {
  const { id } = useParams();
  const { auction, bids, error, deleted, reload } = useAuction(id);
  const { user, isAdmin } = useAuth();
  const { message, modal } = App.useApp();
  const navigate = useNavigate();
  const [reporting, setReporting] = useState(false);

  const back = <Button onClick={() => navigate('/auctions')}>Back to the catalogue</Button>;
  if (deleted) return <div className="page"><Empty title="This lot was withdrawn" action={back}>An admin removed it from the sale.</Empty></div>;
  if (error && !auction) {
    return error.status === 404
      ? <div className="page"><Empty title="There is no such lot" action={back}>The link may be old, or the lot was withdrawn.</Empty></div>
      : <Problem error={error} onRetry={reload} />;
  }
  if (!auction) return <div className="page"><Skeleton active paragraph={{ rows: 10 }} /></div>;

  const live = auction.status === 'ACTIVE';

  const share = async () => {
    const link = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: auction.title, url: link });
      else {
        await navigator.clipboard.writeText(link);
        message.success('Link copied');
      }
    } catch (failure) {
      if (failure.name !== 'AbortError') message.info(link);
    }
  };

  const endNow = () => modal.confirm({
    title: 'End this auction now?',
    content: bids?.length ? `${bids[0].bidderName} wins with ${money(auction.currentPrice)} and pays right away.` : 'Nobody has bid, so it closes unsold.',
    okText: 'End auction',
    onOk: async () => {
      try {
        await admin.endAuction(id);
        message.success('Auction ended');
      } catch (failure) {
        message.error(failure.message);
      }
    },
  });

  return (
    <>
      <section className="block baize">
        <div className="block__inner">
          <Link to="/auctions" className="bar__button" style={{ marginLeft: -10, marginBottom: 14 }}><ArrowLeftOutlined /> Catalogue</Link>
          <div className="block__grid">
            <div className="block__image" style={{ viewTransitionName: 'lot-picture' }}>
              <Picture src={auction.imageUrl} alt={auction.title} eager />
            </div>
            <div>
              <Call auction={auction} onTimeUp={reload} />
              <h1 className="block__title">{auction.title}</h1>
              <Price className="block__price" value={auction.currentPrice} />
              <p className="block__facts" aria-live="polite">
                {bids?.length
                  ? <>{plural(bids.length, 'bid')}, {live ? 'led by' : 'won by'} <b>{bids[0].bidderId === user?.id ? 'you' : bids[0].bidderName}</b></>
                  : bids && 'Starting price'}
              </p>
              <BidPanel auction={auction} bids={bids} />
            </div>
          </div>
          <Room bids={bids} open={live} />
        </div>
      </section>

      <div className="page lot-page">
        <div>
          <section className="lot-page__section">
            <h2>About this lot</h2>
            <p className="lot-page__text">{auction.description || 'The seller added no description.'}</p>
            <dl className="lot-page__meta">
              <dt>Seller</dt>
              <dd style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <Person id={auction.sellerId} name={auction.sellerName || 'Seller'} you={auction.sellerId === user?.id} />
                {auction.sellerVerified && <Verified />}
              </dd>
              <dt>Starting price</dt><dd>{money(auction.startingPrice)}</dd>
              <dt>Listed</dt><dd>{ago(auction.createdAt)}</dd>
              <dt>{live ? 'Closes' : 'Closed'}</dt><dd>{dateTime(auction.endTime)}</dd>
            </dl>
            {auction.isFlagged && <p style={{ marginTop: 16 }}><span className="tag tag--alarm"><FlagOutlined />Flagged by an admin</span> {auction.flaggedReason}</p>}
            <div className="lot-page__actions">
              <Button icon={<ShareAltOutlined />} onClick={share}>Share</Button>
              {user && !isAdmin && user.id !== auction.sellerId && <Button icon={<FlagOutlined />} onClick={() => setReporting(true)}>Report</Button>}
              {isAdmin && live && <Button danger onClick={endNow}>End auction now</Button>}
            </div>
          </section>
          {bids?.length > 0 && (
            <section className="lot-page__section">
              <h2>How the price moved</h2>
              <StepChart auction={auction} bids={bids} />
            </section>
          )}
        </div>
        <section className="sheet">
          <div className="sheet__head"><h2>Bids</h2>{bids?.length > 0 && <span className="muted">Highest first</span>}</div>
          {!bids && !error && <Skeleton active avatar paragraph={{ rows: 3 }} />}
          {!bids && error && <Button onClick={reload}>Load the bids again</Button>}
          {bids && !bids.length && <p className="muted">{live ? 'Nobody has bid yet.' : 'There were no bids.'}</p>}
          {bids?.length > 0 && <Ledger bids={bids} userId={user?.id} />}
        </section>
      </div>
      {user && <ReportDialog auction={auction} open={reporting} onClose={() => setReporting(false)} />}
    </>
  );
}
