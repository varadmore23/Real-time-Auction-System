import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, Input, Segmented, Select, Skeleton } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useAuctions } from '../context/Auctions';
import { useAuth } from '../context/Auth';
import { useAuction } from '../hooks/useAuction';
import { useOpenLot } from '../hooks/useOpenLot';
import { serverNow } from '../utils/clock';
import { plural } from '../utils/format';
import Call from '../components/Call';
import Empty, { Problem } from '../components/Empty';
import LotCard from '../components/LotCard';
import Picture from '../components/Picture';
import Price from '../components/Price';
import Room from '../components/Room';
import SellDialog from '../components/LazySellDialog';
import { AuctionDetail } from '.';

const PAGE = 24;
const LINGER = 7000; // how long a sold lot stays on the block before the next one comes up

const byEnd = (a, b) => Date.parse(a.endTime) - Date.parse(b.endTime);
const SORTS = {
  ending: { label: 'Closing soonest', compare: byEnd },
  newest: { label: 'Newest', compare: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) },
  low: { label: 'Lowest price', compare: (a, b) => a.currentPrice - b.currentPrice },
  high: { label: 'Highest price', compare: (a, b) => b.currentPrice - a.currentPrice },
  bids: { label: 'Most bids', compare: (a, b) => (b.bidCount || 0) - (a.bidCount || 0) },
};

const isOpen = (auction) => auction.status === 'ACTIVE' && Date.parse(auction.endTime) > serverNow();

/** The lot closing next. Stays until it is sold and everyone has seen it, then makes way. */
function useOnTheBlock(auctions) {
  const [id, setId] = useState(null);
  const next = useMemo(() => auctions.filter(isOpen).sort(byEnd)[0]?.id, [auctions]);
  const current = auctions.find((auction) => auction.id === id);
  const finished = current && current.status !== 'ACTIVE';
  useEffect(() => {
    if (!next || next === id) return undefined;
    if (!current) {
      setId(next);
      return undefined;
    }
    if (!finished) return undefined;
    const timer = setTimeout(() => setId(next), LINGER);
    return () => clearTimeout(timer);
  }, [next, id, current, finished]);
  return id || next;
}

/** Holds the block's place while the lots load, so the catalogue below doesn't jump. */
const EmptyBlock = () => (
  <section className="block baize" aria-hidden>
    <div className="block__inner"><div className="block__grid"><div className="block__image" /></div><div className="room" /></div>
  </section>
);

function Block({ id }) {
  const { auction, bids, reload } = useAuction(id);
  const openLot = useOpenLot();
  const picture = useRef(null);
  if (!auction) return <EmptyBlock />;
  const path = `/auctions/${id}`;
  const open = (event) => openLot(event, path, picture.current);
  const live = auction.status === 'ACTIVE';
  return (
    <section className="block baize" aria-label="Closing next">
      <div className="block__inner">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={id} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -60, opacity: 0 }} transition={{ duration: 0.28 }}>
            <div className="block__grid">
              <Link to={path} onClick={open} className="block__image" ref={picture} tabIndex={-1} aria-hidden>
                <Picture src={auction.imageUrl} alt="" eager />
              </Link>
              <div>
                <Call auction={auction} onTimeUp={reload} />
                <h1 className="block__title"><Link to={path} onClick={open}>{auction.title}</Link></h1>
                <Price className="block__price" value={auction.currentPrice} />
                <p className="block__facts">
                  {bids?.length ? <>{plural(bids.length, 'bid')}, {live ? 'led by' : 'won by'} <b>{bids[0].bidderName}</b></> : bids && 'Waiting for the first bid'}
                </p>
                <Link to={path} onClick={open} className="cta">{live ? 'Bid on this lot' : 'See how it went'}</Link>
              </div>
            </div>
            <Room bids={bids} open={live} />
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

export default function AuctionList() {
  const { auctions, loading, error, reload } = useAuctions();
  const { user, ready, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [show, setShow] = useState('open');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('ending');
  const [limit, setLimit] = useState(PAGE);
  const [query, setQuery] = useSearchParams(); // ?sell opens the form, so it survives signing in and Back closes it
  const selling = query.has('sell');
  const block = useOnTheBlock(auctions);

  useEffect(() => { AuctionDetail.preload().catch(() => {}); }, []); // so the first click is instant

  const lots = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const compare = show === 'closed' && sort === 'ending' ? (a, b) => byEnd(b, a) : SORTS[sort].compare;
    return auctions
      .filter((auction) => (show === 'closed' ? auction.status === 'ENDED' : auction.status === 'ACTIVE'))
      .filter((auction) => {
        const text = `${auction.title} ${auction.description || ''} ${auction.sellerName || ''}`.toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .sort(compare);
  }, [auctions, show, search, sort]);

  const shown = lots.slice(0, limit);
  const order = shown.map((auction) => auction.id).join(); // cards glide only when this changes

  const sell = () => setQuery({ sell: '' });
  useEffect(() => {
    if (selling && ready && !user) navigate('/login', { replace: true, state: { from: '/auctions?sell' } });
  }, [selling, ready, user, navigate]);

  if (error && !auctions.length) return <Problem error={error} onRetry={reload} />;
  return (
    <>
      {block ? <Block id={block} /> : loading && <EmptyBlock />}
      <div className="page">
        <div className="tools">
          <h2>The catalogue</h2>
          <Input allowClear prefix={<SearchOutlined />} placeholder="Search lots" aria-label="Search lots" value={search} onChange={(event) => { setSearch(event.target.value); setLimit(PAGE); }} />
          <Segmented value={show} onChange={(value) => { setShow(value); setLimit(PAGE); }} options={[{ label: 'Open', value: 'open' }, { label: 'Closed', value: 'closed' }]} />
          <Select aria-label="Sort by" value={sort} onChange={setSort} style={{ width: 170 }} options={Object.entries(SORTS).map(([value, { label }]) => ({ value, label: value === 'ending' && show === 'closed' ? 'Closed last' : label }))} />
          {!isAdmin && <Button type="primary" icon={<PlusOutlined />} onClick={sell}>Sell something</Button>}
        </div>

        {loading ? (
          <div className="catalogue" aria-busy="true">
            {Array.from({ length: 8 }, (_, i) => <div key={i}><Skeleton.Node active style={{ width: '100%', height: 200 }} /><Skeleton active title={false} paragraph={{ rows: 2 }} style={{ marginTop: 14 }} /></div>)}
          </div>
        ) : lots.length ? (
          <>
            <div className="catalogue">
              <AnimatePresence initial={false} mode="popLayout">
                {shown.map((auction) => (
                  <motion.div key={auction.id} layout="position" layoutDependency={order} exit={{ opacity: 0, scale: 0.94 }} transition={{ type: 'spring', stiffness: 300, damping: 34 }}>
                    <LotCard auction={auction} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            {lots.length > limit && <div style={{ textAlign: 'center', marginTop: 40 }}><Button size="large" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, lots.length - limit)} more</Button></div>}
          </>
        ) : search ? (
          <Empty title={`Nothing matches “${search}”`} action={<Button onClick={() => setSearch('')}>Clear the search</Button>}>Try fewer words, or look among the {show === 'open' ? 'closed' : 'open'} lots.</Empty>
        ) : show === 'open' ? (
          <Empty title="No lots are open right now" action={!isAdmin && <Button type="primary" onClick={sell}>Sell something</Button>}>Put the first one up and it appears here as soon as it is approved.</Empty>
        ) : <Empty title="Nothing has closed yet">Lots move here once the gavel falls.</Empty>}
      </div>
      {user && !isAdmin && <SellDialog open={selling} onClose={() => setQuery({}, { replace: true })} />}
    </>
  );
}
