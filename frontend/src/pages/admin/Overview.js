import React from 'react';
import { Link } from 'react-router-dom';
import { Skeleton } from 'antd';
import dayjs from 'dayjs';
import { admin } from '../../services/api';
import { subscribe } from '../../services/realtime';
import { useAuctions } from '../../context/Auctions';
import { useLoad } from '../../hooks/useLoad';
import { ago, count, money } from '../../utils/format';
import BarChart from '../../components/BarChart';
import { Problem } from '../../components/Empty';
import Paddle from '../../components/Paddle';

const FEES = ['LISTING_FEE_CREDIT', 'PROCESSING_FEE'];
const DAYS = 14;

/** Totals per day for the last two weeks, days without any included. */
const perDay = (items, timeOf, valueOf) => {
  const totals = new Map();
  items.forEach((item) => {
    const day = dayjs(timeOf(item)).format('YYYY-MM-DD');
    totals.set(day, (totals.get(day) || 0) + valueOf(item));
  });
  return Array.from({ length: DAYS }, (_, i) => {
    const day = dayjs().subtract(DAYS - 1 - i, 'day');
    return { label: day.format('D MMM'), value: Math.round((totals.get(day.format('YYYY-MM-DD')) || 0) * 100) / 100 };
  });
};

const load = async () => {
  const [status, people, transactions, bids] = await Promise.all([admin.status(), admin.users(), admin.transactions(), admin.recentBids()]);
  return { status, people, fees: transactions.filter((row) => FEES.includes(row.transactionType)), bids };
};

export default function Overview() {
  const { auctions } = useAuctions();
  const { data, error, reload } = useLoad(load);
  React.useEffect(() => {
    let timer;
    const stop = subscribe('/topic/auctions', () => { // at most one refresh every two seconds
      timer = timer || setTimeout(() => { timer = null; reload(); }, 2000);
    });
    return () => { stop(); clearTimeout(timer); };
  }, [reload]);

  if (error && !data) return <Problem error={error} onRetry={reload} />;
  if (!data) return <Skeleton active paragraph={{ rows: 8 }} />;

  const { status, people, fees, bids } = data;
  const sold = auctions.filter((auction) => auction.status === 'ENDED' && auction.winnerId);
  const titles = new Map(auctions.map((auction) => [auction.id, auction.title]));
  const tallies = [
    ['Open lots', count(status.activeAuctions)],
    ['Bids placed', count(status.totalBids)],
    ['Lots sold', count(sold.length)],
    ['Fees earned', money(fees.reduce((sum, row) => sum + Number(row.amount), 0))],
    ['People', count(people.length)],
  ];
  return (
    <div className="stack">
      <dl className="tallies">{tallies.map(([name, value]) => <div className="tally" key={name}><dt>{name}</dt><dd className="figure">{value}</dd></div>)}</dl>
      <div className="halves">
        <section className="sheet"><h2>Fees earned per day</h2><BarChart title="Fees earned per day" rows={perDay(fees, (row) => row.createdAt, (row) => Number(row.amount))} format={money} /></section>
        <section className="sheet"><h2>Value of lots sold per day</h2><BarChart title="Value of lots sold per day" rows={perDay(sold, (lot) => lot.endTime, (lot) => Number(lot.currentPrice))} format={money} /></section>
      </div>
      <section className="sheet">
        <h2>Latest bids</h2>
        {bids.length ? (
          <ol className="ledger ledger--whole">
            {bids.slice(0, 10).map((bid) => (
              <li key={bid.id} className="ledger__row">
                <Paddle id={bid.bidderId} size={34} handle={false} tone="baize" />
                <div className="ledger__who"><div>{bid.bidderName} <span className="muted" style={{ fontWeight: 400 }}>on <Link to={`/auctions/${bid.auctionId}`}>{titles.get(bid.auctionId) || 'a lot'}</Link></span></div><span className="ledger__when">{ago(bid.timestamp)}, server {bid.serverId}</span></div>
                <span className="ledger__amount">{money(bid.amount)}</span>
              </li>
            ))}
          </ol>
        ) : <p className="muted">No bids yet.</p>}
      </section>
    </div>
  );
}
