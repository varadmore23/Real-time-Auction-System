import React, { useState } from 'react';
import { Select, Table } from 'antd';
import { admin } from '../../services/api';
import { useLoad } from '../../hooks/useLoad';
import { money } from '../../utils/format';
import { Problem } from '../../components/Empty';
import { Person } from '../../components/Paddle';
import Transactions from '../../components/Transactions';

const KINDS = [
  { value: 'ALL', label: 'Everything' }, { value: 'DEPOSIT', label: 'Money added' }, { value: 'AUCTION_PAYOUT', label: 'Purchases and sales' },
  { value: 'PROCESSING_FEE', label: 'Sale fees' }, { value: 'LISTING_FEE_CREDIT', label: 'Listing fees' },
];
const load = async () => {
  const [wallets, transactions, people] = await Promise.all([admin.wallets(), admin.transactions(), admin.users()]);
  const names = new Map(people.map((person) => [person.id, person.username]));
  return { wallets: wallets.map((item) => ({ ...item, name: names.get(item.userId) || 'Unknown' })), transactions };
};

export default function Money() {
  const { data, error, reload } = useLoad(load);
  const [kind, setKind] = useState('ALL');
  if (error && !data) return <Problem error={error} onRetry={reload} />;
  return (
    <div className="stack">
      <section className="sheet">
        <div className="sheet__head"><h2>Wallets</h2>{data && <span className="muted">{money(data.wallets.reduce((sum, item) => sum + Number(item.balance), 0))} in total</span>}</div>
        <Table rowKey="id" dataSource={data?.wallets} loading={!data} scroll={{ x: 'max-content' }} pagination={{ pageSize: 8, hideOnSinglePage: true, showSizeChanger: false }}
          columns={[
            { title: 'Person', dataIndex: 'name', render: (name, row) => <Person id={row.userId} name={name} />, sorter: (a, b) => a.name.localeCompare(b.name) },
            { title: 'Balance', dataIndex: 'balance', align: 'right', render: money, sorter: (a, b) => a.balance - b.balance, defaultSortOrder: 'descend' },
          ]} />
      </section>
      <section className="sheet">
        <div className="tools"><h2>Transactions</h2><Select aria-label="Kind of transaction" value={kind} onChange={setKind} options={KINDS} style={{ width: 210 }} /></div>
        <Transactions rows={(data?.transactions || []).filter((row) => kind === 'ALL' || row.transactionType === kind)} loading={!data} pageSize={12} />
      </section>
    </div>
  );
}
