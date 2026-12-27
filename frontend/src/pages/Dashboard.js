import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Button, Skeleton, Tabs } from 'antd';
import { users } from '../services/api';
import { useAccount } from '../context/Account';
import { useAuctions } from '../context/Auctions';
import { useAuth } from '../context/Auth';
import { useTimeLeft } from '../utils/clock';
import { ago, duration, money, plural } from '../utils/format';
import Empty from '../components/Empty';
import LotRow from '../components/LotRow';
import SellDialog from '../components/LazySellDialog';

const Closing = ({ endTime }) => {
  const left = useTimeLeft(endTime);
  return left > 0 ? `closes in ${duration(left)}` : 'closing now';
};
const browse = <Link to="/auctions"><Button type="primary">Browse the catalogue</Button></Link>;

function Bids() {
  const { bids, loaded } = useAccount();
  const { auctions } = useAuctions();
  const lots = useMemo(() => {
    const latest = new Map(); // newest first, so the first one seen is my highest
    bids.forEach((bid) => latest.has(bid.auctionId) || latest.set(bid.auctionId, bid));
    return [...latest.values()].map((bid) => {
      const live = auctions.find((auction) => auction.id === bid.auctionId);
      const price = Math.max(Number(bid.currentPrice || 0), Number(live?.currentPrice || 0));
      return { ...bid, price, status: live?.status || bid.auctionStatus, leading: Number(bid.amount) >= price };
    });
  }, [bids, auctions]);

  if (!loaded) return <Skeleton active />;
  if (!lots.length) return <Empty title="You haven't bid yet" action={browse}>Lots you bid on show up here, so you can see at a glance where you're in front.</Empty>;
  const open = lots.filter((lot) => lot.status === 'ACTIVE').sort((a, b) => Date.parse(a.auctionEndTime) - Date.parse(b.auctionEndTime));
  const closed = lots.filter((lot) => lot.status !== 'ACTIVE');
  const row = (lot) => (
    <LotRow
      key={lot.auctionId} id={lot.auctionId} image={lot.auctionImageUrl} title={lot.auctionTitle} price={money(lot.price)}
      line={lot.status === 'ACTIVE'
        ? <>Your bid {money(lot.amount)}, <Closing endTime={lot.auctionEndTime} /></>
        : `Your bid ${money(lot.amount)}, closed ${ago(lot.auctionEndTime)}`}
      tag={lot.status === 'ACTIVE'
        ? <span className={`tag ${lot.leading ? 'tag--lead' : 'tag--alarm'}`}>{lot.leading ? "You're in front" : 'Outbid'}</span>
        : <span className={`tag ${lot.leading ? 'tag--good' : ''}`}>{lot.leading ? 'Won' : 'Lost'}</span>}
    />
  );
  return (
    <div className="stack">
      {open.length > 0 && <section className="sheet"><h2>In the running</h2><div className="rows">{open.map(row)}</div></section>}
      {closed.length > 0 && <section className="sheet"><h2>Closed</h2><div className="rows">{closed.map(row)}</div></section>}
    </div>
  );
}

function useLots(load) {
  const { user } = useAuth();
  const { auctions } = useAuctions(); // a change anywhere may be about one of these
  const [lots, setLots] = useState(null);
  const signature = auctions.filter((auction) => auction.sellerId === user.id || auction.winnerId === user.id)
    .map((auction) => auction.id + auction.status + auction.currentPrice).join();
  useEffect(() => {
    let current = true;
    load(user.id).then((found) => current && setLots(found)).catch(() => current && setLots((was) => was || []));
    return () => { current = false; };
  }, [load, user.id, signature]);
  return lots;
}

function Won() {
  const lots = useLots(users.won);
  if (!lots) return <Skeleton active />;
  if (!lots.length) return <Empty title="Nothing won yet" action={browse}>When the gavel falls on your bid, the lot lands here.</Empty>;
  return (
    <div className="sheet rows">
      {lots.map((lot) => <LotRow key={lot.id} id={lot.id} image={lot.imageUrl} title={lot.title} line={`Won ${ago(lot.endTime)} from ${lot.sellerName}`} price={money(lot.currentPrice)} />)}
    </div>
  );
}

const SALE = {
  PENDING: ['Under review', ''], ACTIVE: ['Open', 'tag--lead'], INACTIVE: ['Not approved', 'tag--alarm'],
};
function Selling({ onSell }) {
  const lots = useLots(users.auctions);
  if (!lots) return <Skeleton active />;
  if (!lots.length) return <Empty title="You aren't selling anything" action={<Button type="primary" onClick={onSell}>Sell something</Button>}>Add a photo and a starting price. Once approved, your lot is open to everyone.</Empty>;
  return (
    <div className="sheet rows">
      {[...lots].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map((lot) => {
        const [label, tone] = SALE[lot.status] || (lot.winnerId ? ['Sold', 'tag--good'] : ['Unsold', '']);
        const when = lot.status === 'ACTIVE' ? <Closing endTime={lot.endTime} />
          : lot.status === 'ENDED' ? `closed ${ago(lot.endTime)}` : lot.imageValidationNotes || 'waiting for approval';
        return <LotRow key={lot.id} id={lot.id} image={lot.imageUrl} title={lot.title} line={<>{plural(lot.bidCount || 0, 'bid')}, {when}</>} price={money(lot.currentPrice)} tag={<span className={`tag ${tone}`}>{label}</span>} />;
      })}
    </div>
  );
}

function Messages() {
  const { user } = useAuth();
  const { messages, loaded, refresh } = useAccount();
  const [open, setOpen] = useState(null);
  const read = async (message) => {
    setOpen(open === message.id ? null : message.id);
    if (!message.read) {
      await users.readMessage(user.id, message.id).catch(() => {});
      refresh();
    }
  };
  if (!loaded) return <Skeleton active />;
  if (!messages.length) return <Empty title="No messages">News about your bids, sales and reports arrives here.</Empty>;
  return (
    <div className="sheet letters">
      {messages.map((message) => (
        <button key={message.id} type="button" className={`letter ${message.read ? '' : 'letter--unread'}`} aria-expanded={open === message.id} onClick={() => read(message)}>
          <i />
          <span>
            <b>{message.subject}</b>{!message.read && <span className="visually-hidden"> (unread)</span>}
            {open === message.id && <p>{message.content} {message.auctionId && <Link to={`/auctions/${message.auctionId}`} onClick={(event) => event.stopPropagation()}>See the lot</Link>}</p>}
          </span>
          <span className="muted">{ago(message.createdAt)}</span>
        </button>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { unread } = useAccount();
  const [params, setParams] = useSearchParams();
  const [selling, setSelling] = useState(false);
  const sell = useCallback(() => setSelling(true), []);
  return (
    <div className="page">
      <div className="page__head"><h1>My bids and sales</h1><Button type="primary" onClick={sell}>Sell something</Button></div>
      <Tabs
        activeKey={params.get('tab') || 'bids'} onChange={(tab) => setParams({ tab }, { replace: true })}
        items={[
          { key: 'bids', label: 'Bids', children: <Bids /> },
          { key: 'won', label: 'Won', children: <Won /> },
          { key: 'selling', label: 'Selling', children: <Selling onSell={sell} /> },
          { key: 'messages', label: <Badge count={unread} size="small" offset={[10, 0]}><span style={{ fontSize: 16, color: 'var(--ink)' }}>Messages</span></Badge>, children: <Messages /> },
        ]}
      />
      <SellDialog open={selling} onClose={() => setSelling(false)} />
    </div>
  );
}
