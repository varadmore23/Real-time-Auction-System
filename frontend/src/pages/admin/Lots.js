import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Input, Segmented, Space, Table } from 'antd';
import { admin } from '../../services/api';
import { useAuctions } from '../../context/Auctions';
import { dateTime, money } from '../../utils/format';
import { useAct } from './useAct';

const STATUS = { ACTIVE: ['Open', 'tag--lead'], PENDING: ['Under review', ''], ENDED: ['Closed', 'tag--good'], INACTIVE: ['Withdrawn', 'tag--alarm'] };

export default function Lots() {
  const { auctions, loading, reload } = useAuctions();
  const { act, modal } = useAct();
  const [show, setShow] = useState('ALL');
  const [search, setSearch] = useState('');
  const rows = useMemo(() => auctions.filter((lot) => (show === 'ALL' || (show === 'FLAGGED' ? lot.isFlagged : lot.status === show))
    && `${lot.title} ${lot.sellerName}`.toLowerCase().includes(search.toLowerCase())), [auctions, show, search]);

  const end = (lot) => modal.confirm({
    title: `End “${lot.title}” now?`, okText: 'End auction',
    content: lot.bidCount ? `The highest bidder wins with ${money(lot.currentPrice)} and pays right away.` : 'Nobody has bid, so it closes unsold.',
    onOk: () => act(() => admin.endAuction(lot.id), 'Auction ended'),
  });
  const remove = (lot) => modal.confirm({
    title: `Delete “${lot.title}”?`, okText: 'Delete for good', okButtonProps: { danger: true }, content: 'The lot and all its bids are erased. This cannot be undone.',
    onOk: async () => { if (await act(() => admin.deleteAuction(lot.id), 'Lot deleted')) reload(); },
  });

  return (
    <section className="sheet">
      <div className="tools">
        <Input.Search allowClear placeholder="Search by title or seller" aria-label="Search auctions" onChange={(event) => setSearch(event.target.value)} style={{ maxWidth: 300 }} />
        <Segmented value={show} onChange={setShow} options={[{ label: 'All', value: 'ALL' }, { label: 'Open', value: 'ACTIVE' }, { label: 'Under review', value: 'PENDING' }, { label: 'Closed', value: 'ENDED' }, { label: 'Flagged', value: 'FLAGGED' }]} />
      </div>
      <Table
        rowKey="id" dataSource={rows} loading={loading} scroll={{ x: 'max-content' }} pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }} locale={{ emptyText: 'No auctions match' }}
        columns={[
          { title: 'Lot', dataIndex: 'title', render: (title, lot) => <Link to={`/auctions/${lot.id}`} style={{ fontWeight: 600 }}>{title}</Link> },
          { title: 'Seller', dataIndex: 'sellerName' },
          { title: 'Price', dataIndex: 'currentPrice', align: 'right', render: money, sorter: (a, b) => a.currentPrice - b.currentPrice },
          { title: 'Bids', dataIndex: 'bidCount', align: 'right', sorter: (a, b) => a.bidCount - b.bidCount },
          { title: 'Closes', dataIndex: 'endTime', render: dateTime, sorter: (a, b) => Date.parse(a.endTime) - Date.parse(b.endTime) },
          { title: 'Status', dataIndex: 'status', render: (status, lot) => <Space size={6}><span className={`tag ${STATUS[status]?.[1] || ''}`}>{STATUS[status]?.[0] || status}</span>{lot.isFlagged && <span className="tag tag--alarm">Flagged</span>}</Space> },
          { key: 'actions', align: 'right', render: (_, lot) => <Space>{lot.status === 'ACTIVE' && <Button size="small" onClick={() => end(lot)}>End now</Button>}{lot.isFlagged && <Button size="small" danger onClick={() => remove(lot)}>Delete</Button>}</Space> },
        ]}
      />
    </section>
  );
}
