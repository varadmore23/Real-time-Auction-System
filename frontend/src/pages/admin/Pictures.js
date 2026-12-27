import React, { useState } from 'react';
import { Button, Segmented, Skeleton } from 'antd';
import { admin } from '../../services/api';
import { useLoad } from '../../hooks/useLoad';
import { money } from '../../utils/format';
import Empty, { Problem } from '../../components/Empty';
import Picture from '../../components/Picture';
import { useAct } from './useAct';

const GROUPS = { waiting: ['pending', 'flagged'], approved: ['approved'], rejected: ['rejected'] };

export default function Pictures({ onChange }) {
  const { data, error, reload } = useLoad(admin.images);
  const { act, ask } = useAct();
  const [show, setShow] = useState('waiting');
  const [busy, setBusy] = useState(null);
  if (error && !data) return <Problem error={error} onRetry={reload} />;
  if (!data) return <Skeleton active />;

  const refresh = () => { reload(); onChange(); };
  const approve = async (item) => {
    setBusy(item.auctionId);
    if (await act(() => admin.approveImage(item.auctionId, ''), 'Approved. The lot is open for bids.')) refresh();
    setBusy(null);
  };
  const reject = (item) => ask({
    title: `Reject “${item.title}”?`, content: `The lot is withdrawn and ${item.sellerUsername} can't bid or sell for 12 hours.`, placeholder: 'What is wrong with the photo? The seller reads this.', okText: 'Reject', danger: true,
    onOk: async (note) => { const done = await act(() => admin.rejectImage(item.auctionId, note), 'Rejected'); if (done) refresh(); return done; },
  });
  const items = data.filter((item) => GROUPS[show].includes(item.imageValidationStatus));

  return (
    <>
      <Segmented value={show} onChange={setShow} options={[{ label: 'Waiting', value: 'waiting' }, { label: 'Approved', value: 'approved' }, { label: 'Rejected', value: 'rejected' }]} style={{ marginBottom: 20 }} />
      {!items.length ? <Empty title={show === 'waiting' ? 'Nothing to review' : `No ${show} listings`}>{show === 'waiting' && 'New listings that need a second look appear here.'}</Empty> : (
        <div className="review">
          {items.slice(0, 60).map((item) => (
            <article key={item.auctionId} className="sheet review__item">
              <div className="review__image"><Picture src={item.imageUrl} alt={item.title} /></div>
              <div className="review__body">
                <h3>{item.title}</h3>
                <p className="muted">From {item.sellerUsername}{item.startingPrice && `, starting at ${money(item.startingPrice)}`}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {item.fraudRiskScore !== null && item.fraudRiskScore !== undefined && <span className={`tag ${item.fraudRiskScore > 30 ? 'tag--alarm' : 'tag--good'}`}>Risk {item.fraudRiskScore} of 100</span>}
                  {item.isDuplicate && <span className="tag tag--alarm">Used in another listing</span>}
                  {item.isStockImage && <span className="tag tag--alarm">Stock photo</span>}
                  {!item.imageUrl && <span className="tag">No photo</span>}
                </div>
                {item.imageValidationNotes && <p style={{ fontSize: '0.9375rem' }}>{item.imageValidationNotes}</p>}
                {show === 'waiting' && <div className="review__buttons"><Button type="primary" loading={busy === item.auctionId} onClick={() => approve(item)}>Approve</Button><Button danger onClick={() => reject(item)}>Reject</Button></div>}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
