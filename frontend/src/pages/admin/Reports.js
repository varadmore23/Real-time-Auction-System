import React from 'react';
import { Link } from 'react-router-dom';
import { Button, Skeleton, Space, Table } from 'antd';
import { admin } from '../../services/api';
import { assetUrl } from '../../services/config';
import { useAuctions } from '../../context/Auctions';
import { useLoad } from '../../hooks/useLoad';
import { ago, dateTime, money } from '../../utils/format';
import { Problem } from '../../components/Empty';
import { useAct } from './useAct';

const load = async () => {
  const [reports, alerts, failed, people] = await Promise.all([admin.reports(), admin.alerts(), admin.failedBids(), admin.users()]);
  return { reports, alerts, failed: [...failed].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)), names: new Map(people.map((person) => [person.id, person.username])) };
};
const ALERTS = { RAPID_BIDDING: 'Rapid bidding', LARGE_FLUCTUATION: 'Large jump', AUTO_BIDDING: 'Looks automated' };

export default function Reports({ onChange }) {
  const { data, error, reload } = useLoad(load);
  const { auctions } = useAuctions();
  const { act, ask } = useAct();
  if (error && !data) return <Problem error={error} onRetry={reload} />;
  if (!data) return <Skeleton active />;

  const titles = new Map(auctions.map((auction) => [auction.id, auction.title]));
  const lot = (id) => (titles.has(id) ? <Link to={`/auctions/${id}`}>{titles.get(id)}</Link> : <span className="muted">Deleted lot</span>);
  const run = async (action, done) => { const worked = await act(action, done); if (worked) { reload(); onChange(); } return worked; };
  const review = (report, status) => ask({
    title: status === 'reviewed' ? `Flag “${report.auctionTitle}”?` : 'Dismiss this report?', danger: status === 'reviewed', okText: status === 'reviewed' ? 'Flag the lot' : 'Dismiss',
    content: status === 'reviewed' ? 'If the seller is not verified, bidding stops. You can delete the lot afterwards under Auctions.' : 'The lot stays as it is.', placeholder: 'Note for the person who reported it',
    onOk: (note) => run(() => admin.reviewReport(report.id, status, note), status === 'reviewed' ? 'Lot flagged' : 'Report dismissed'),
  });
  const waiting = data.reports.filter((report) => report.status === 'pending');
  const done = data.reports.filter((report) => report.status !== 'pending');

  return (
    <div className="stack">
      <section className="sheet">
        <h2>Reports to look at</h2>
        {!waiting.length && <p className="muted" style={{ marginTop: 8 }}>None right now.</p>}
        {waiting.map((report) => (
          <div key={report.id} style={{ borderTop: '1px solid var(--line)', padding: '16px 0', marginTop: 12 }}>
            <h3><Link to={`/auctions/${report.auctionId}`}>{report.auctionTitle}</Link></h3>
            <p style={{ margin: '6px 0', maxWidth: '70ch' }}>{report.reason}</p>
            <p className="muted">{report.reporterUsername} reported {report.sellerUsername} {ago(report.createdAt)}. {report.evidenceUrl && <a href={assetUrl(report.evidenceUrl)} target="_blank" rel="noreferrer">See the attachment</a>}</p>
            <Space style={{ marginTop: 12 }}><Button danger onClick={() => review(report, 'reviewed')}>Flag the lot</Button><Button onClick={() => review(report, 'rejected')}>Dismiss</Button></Space>
          </div>
        ))}
        {done.length > 0 && <p className="muted" style={{ marginTop: 12 }}>{done.length} handled earlier.</p>}
      </section>
      <section className="sheet">
        <h2>Unusual bidding</h2>
        <Table rowKey="id" dataSource={data.alerts} scroll={{ x: 'max-content' }} pagination={{ pageSize: 8, hideOnSinglePage: true, showSizeChanger: false }} locale={{ emptyText: 'Nothing unusual' }}
          columns={[
            { title: 'What', dataIndex: 'alertType', render: (type, alert) => <span className={`tag ${alert.severity === 'HIGH' ? 'tag--alarm' : ''}`}>{ALERTS[type] || type}</span> },
            { title: 'Lot', dataIndex: 'auctionId', render: lot }, { title: 'Bidder', dataIndex: 'bidderId', render: (id) => data.names.get(id) || 'Unknown' },
            { title: 'Details', dataIndex: 'message' }, { title: 'When', dataIndex: 'detectedAt', render: ago },
            { key: 'actions', align: 'right', render: (_, alert) => <Button size="small" onClick={() => run(() => admin.acknowledgeAlert(alert.id), 'Marked as seen')}>Mark as seen</Button> },
          ]} />
      </section>
      <section className="sheet">
        <h2>Refused bids</h2>
        <Table rowKey="id" dataSource={data.failed} scroll={{ x: 'max-content' }} pagination={{ pageSize: 8, hideOnSinglePage: true, showSizeChanger: false }} locale={{ emptyText: 'No bids were refused' }}
          columns={[
            { title: 'When', dataIndex: 'timestamp', render: dateTime }, { title: 'Bidder', dataIndex: 'bidderId', render: (id) => data.names.get(id) || 'Unknown' },
            { title: 'Lot', dataIndex: 'auctionId', render: lot }, { title: 'Amount', dataIndex: 'amount', align: 'right', render: money }, { title: 'Why', dataIndex: 'errorMessage' },
          ]} />
      </section>
    </div>
  );
}
