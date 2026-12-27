import React, { useState } from 'react';
import { Button, Dropdown, Image, Input, Space, Table } from 'antd';
import { admin } from '../../services/api';
import { assetUrl } from '../../services/config';
import { useLoad } from '../../hooks/useLoad';
import { dateTime } from '../../utils/format';
import { Problem } from '../../components/Empty';
import { Person } from '../../components/Paddle';
import { useAct } from './useAct';

const load = async () => {
  const [people, verifications] = await Promise.all([admin.users(), admin.verifications()]);
  return { people, waiting: verifications.filter((item) => item.verificationStatus === 'pending') };
};
const standing = (person) => {
  if (person.status === 'BANNED') return 'banned';
  return Date.parse(person.suspendedUntil) > Date.now() ? 'suspended' : 'active';
};

export default function People({ onChange }) {
  const { data, error, reload } = useLoad(load);
  const { act, ask } = useAct();
  const [search, setSearch] = useState('');
  if (error && !data) return <Problem error={error} onRetry={reload} />;

  const refresh = () => { reload(); onChange(); };
  const run = async (action, done) => { const worked = await act(action, done); if (worked) refresh(); return worked; };
  const suspend = (person, hours, label) => ask({ title: `Suspend ${person.username} for ${label}?`, content: 'They can look around but not bid or sell.', placeholder: 'Reason', okText: 'Suspend', danger: true, onOk: (note) => run(() => admin.suspend(person.id, hours, note), `${person.username} is suspended`) });
  const ban = (person) => ask({ title: `Ban ${person.username}?`, content: 'They can no longer bid or sell, until you lift the ban.', placeholder: 'Reason', okText: 'Ban', danger: true, onOk: (note) => run(() => admin.ban(person.id, note), `${person.username} is banned`) });
  const reject = (person) => ask({ title: `Reject ${person.username}'s documents?`, content: 'They can send new ones.', placeholder: 'What should they fix?', okText: 'Reject', danger: true, onOk: (note) => run(() => admin.verify(person.userId, 'rejected', note), 'Rejected') });

  const rows = (data?.people || []).filter((person) => `${person.username} ${person.email}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="stack">
      {data?.waiting.length > 0 && (
        <section className="sheet">
          <h2>Waiting to be verified</h2>
          {data.waiting.map((person) => (
            <div key={person.userId} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20, marginTop: 18 }}>
              <Person id={person.userId} name={person.username} />
              <Image.PreviewGroup><Space>{[person.idFrontUrl, person.idBackUrl, person.selfieWithIdUrl].filter(Boolean).map((url, i) => <Image key={i} src={assetUrl(url)} alt={`Document ${i + 1} from ${person.username}`} width={96} height={72} style={{ objectFit: 'cover', borderRadius: 6 }} />)}</Space></Image.PreviewGroup>
              <Space style={{ marginLeft: 'auto' }}><Button type="primary" onClick={() => run(() => admin.verify(person.userId, 'verified', ''), `${person.username} is verified`)}>Verify</Button><Button danger onClick={() => reject(person)}>Reject</Button></Space>
            </div>
          ))}
        </section>
      )}
      <section className="sheet">
        <div className="tools"><h2>Everyone</h2><Input.Search allowClear placeholder="Search by name or email" aria-label="Search people" onChange={(event) => setSearch(event.target.value)} style={{ maxWidth: 300 }} /></div>
        <Table
          rowKey="id" dataSource={rows} loading={!data} scroll={{ x: 'max-content' }} pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
          columns={[
            { title: 'Person', dataIndex: 'username', render: (name, person) => <Person id={person.id} name={name} />, sorter: (a, b) => a.username.localeCompare(b.username) },
            { title: 'Email', dataIndex: 'email' },
            { title: 'Joined', dataIndex: 'createdAt', render: dateTime, sorter: (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) },
            { title: 'Seller', dataIndex: 'isVerifiedSeller', render: (verified) => (verified ? <span className="tag tag--good">Verified</span> : <span className="muted">Not verified</span>) },
            { title: 'Standing', key: 'standing', render: (_, person) => ({ active: <span className="muted">Good</span>, banned: <span className="tag tag--alarm">Banned</span>, suspended: <span className="tag tag--alarm">Suspended until {dateTime(person.suspendedUntil)}</span> }[standing(person)]) },
            {
              key: 'actions', align: 'right', render: (_, person) => {
                if (person.username === 'admin') return null;
                if (standing(person) !== 'active') return <Button size="small" onClick={() => run(() => admin.reinstate(person.id), `${person.username} can bid and sell again`)}>{person.status === 'BANNED' ? 'Lift ban' : 'End suspension'}</Button>;
                return <Dropdown trigger={['click']} menu={{ items: [{ key: 1, label: 'Suspend for a day', onClick: () => suspend(person, 24, 'a day') }, { key: 2, label: 'Suspend for a week', onClick: () => suspend(person, 168, 'a week') }, { key: 3, label: 'Ban', danger: true, onClick: () => ban(person) }] }}><Button size="small">Restrict</Button></Dropdown>;
              },
            },
          ]}
        />
      </section>
    </div>
  );
}
