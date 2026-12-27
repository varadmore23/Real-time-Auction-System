import React from 'react';
import { Badge, Tabs } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { admin } from '../../services/api';
import { useLoad } from '../../hooks/useLoad';
import Overview from './Overview';
import Lots from './Lots';
import People from './People';
import Pictures from './Pictures';
import Reports from './Reports';
import Money from './Money';
import Servers from './Servers';

/** How much is waiting for a decision, shown on the tabs. */
const waiting = async () => {
  const [images, verifications, reports, alerts] = await Promise.all([admin.images(), admin.verifications(), admin.reports(), admin.alerts()]);
  return {
    pictures: images.filter((item) => ['pending', 'flagged'].includes(item.imageValidationStatus)).length,
    people: verifications.filter((item) => item.verificationStatus === 'pending').length,
    reports: reports.filter((item) => item.status === 'pending').length + alerts.length,
  };
};

export default function Admin() {
  const [params, setParams] = useSearchParams();
  const { data, reload } = useLoad(waiting);
  const label = (text, n) => <Badge count={n || 0} size="small" offset={[10, 0]}><span style={{ fontSize: 16, color: 'var(--ink)' }}>{text}</span></Badge>;
  return (
    <div className="page">
      <div className="page__head"><h1>Running the room</h1></div>
      <Tabs
        activeKey={params.get('tab') || 'overview'} onChange={(tab) => setParams({ tab }, { replace: true })} destroyOnHidden
        items={[
          { key: 'overview', label: label('Overview'), children: <Overview /> },
          { key: 'pictures', label: label('Listings to review', data?.pictures), children: <Pictures onChange={reload} /> },
          { key: 'lots', label: label('Auctions'), children: <Lots /> },
          { key: 'people', label: label('People', data?.people), children: <People onChange={reload} /> },
          { key: 'reports', label: label('Reports and alerts', data?.reports), children: <Reports onChange={reload} /> },
          { key: 'money', label: label('Money'), children: <Money /> },
          { key: 'servers', label: label('Servers'), children: <Servers /> },
        ]}
      />
    </div>
  );
}
