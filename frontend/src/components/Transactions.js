import React from 'react';
import { Table } from 'antd';
import { changeOf, kindOf } from '../utils/transactions';
import { dateTime, money } from '../utils/format';

export default function Transactions({ rows, loading, pageSize = 10 }) {
  return (
    <Table
      rowKey="id" dataSource={rows} loading={loading} scroll={{ x: 'max-content' }} pagination={{ pageSize, hideOnSinglePage: true, showSizeChanger: false }}
      locale={{ emptyText: 'No transactions yet' }}
      columns={[
        { title: 'When', dataIndex: 'createdAt', render: dateTime },
        { title: 'What', key: 'kind', render: (_, row) => kindOf(row) },
        { title: 'Details', dataIndex: 'description', render: (text) => <span className="muted">{text}</span> },
        { title: 'Amount', key: 'amount', align: 'right', render: (_, row) => { const change = changeOf(row); return <b className={change >= 0 ? 'gain' : ''}>{change >= 0 ? '+' : '−'}{money(Math.abs(change))}</b>; } },
        { title: 'Balance', dataIndex: 'balanceAfter', align: 'right', render: money },
      ]}
    />
  );
}
