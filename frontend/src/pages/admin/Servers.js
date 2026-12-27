import React from 'react';
import { Button, Skeleton } from 'antd';
import { admin } from '../../services/api';
import { useLoad } from '../../hooks/useLoad';
import { count, duration } from '../../utils/format';
import { Problem } from '../../components/Empty';
import { useAct } from './useAct';

const load = async () => {
  const [status, lag] = await Promise.all([admin.status(), admin.replicationLag()]);
  return { status, lag: lag.peerLag || {} };
};

export default function Servers() {
  const { data, error, reload } = useLoad(load, 5000);
  const { act } = useAct();
  if (error && !data) return <Problem error={error} onRetry={reload} />;
  if (!data) return <Skeleton active />;
  const { status, lag } = data;
  const up = status.servers.filter((server) => server.healthy).length;
  const elect = async () => {
    await act(admin.triggerElection, 'Election started. The highest-numbered server that answers takes over.');
    setTimeout(reload, 1500);
  };
  return (
    <div className="stack">
      <div className="page__head" style={{ marginBottom: 0 }}>
        <p>{up} of {status.servers.length} servers are up. {status.coordinatorId > 0 ? `Server ${status.coordinatorId} coordinates them` : 'No coordinator has been elected yet'}; if it goes down, the others elect a new one.</p>
        <Button onClick={elect}>Hold an election</Button>
      </div>
      <div className="nodes">
        {[...status.servers].sort((a, b) => a.serverId - b.serverId).map((server) => (
          <section key={server.serverId} className={`sheet node ${server.healthy ? '' : 'node--down'}`}>
            <div className="node__head"><span className="node__light" /><h2>Server {server.serverId}</h2>{server.healthy && server.serverId === status.coordinatorId && <span className="tag tag--lead">Coordinator</span>}</div>
            {server.healthy ? (
              <dl>
                <dt>Up for</dt><dd>{duration(server.uptime)}</dd>
                <dt>Open connections</dt><dd>{count(server.activeConnections)}</dd>
                <dt>Logical clock</dt><dd>{count(server.logicalClock)}</dd>
                <dt>Response time</dt><dd>{server.serverId === status.serverId ? 'Answered this page' : lag[server.serverId] >= 0 ? `${lag[server.serverId]} ms` : 'No answer'}</dd>
              </dl>
            ) : <p className="muted">Not answering. The other servers carry on without it.</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
