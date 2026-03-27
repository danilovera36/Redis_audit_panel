import React, { useEffect, useState } from 'react';
import api from '../api';

type Props = {
  user: { username: string; role: string };
};

type AuditLog = {
  id: number;
  user: string;
  action: string;
  key_pattern: string | null;
  key_exact: string | null;
  metadata: any;
  ip_address: string | null;
  created_at: string;
};

const AuditPage: React.FC<Props> = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const resp = await api.get('/audit/');
      setLogs(resp.data);
    } catch (err) {
      console.error('Error fetching audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString('en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getBadgeClass = (action: string) => {
    if (action === 'DELETE_KEY') return 'badge badge-danger';
    if (action === 'VIEW_KEY') return 'badge badge-success';
    return 'badge badge-primary';
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-eyebrow">Audit</div>
        <h2 className="page-title">Activity Logs</h2>
        <p className="page-subtitle">
          All relevant Redis operations are recorded here for auditing.
        </p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Logs</div>
          <div className="stat-value">{logs.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Deleted Keys</div>
          <div className="stat-value">
            {logs.filter((l) => l.action === 'DELETE_KEY').length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Viewed Keys</div>
          <div className="stat-value">
            {logs.filter((l) => l.action === 'VIEW_KEY').length}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">History</h3>
          <button
            className="btn btn-secondary"
            onClick={fetchLogs}
            disabled={loading}
          >
            {loading ? 'Updating...' : 'Refresh'}
          </button>
        </div>

        {loading ? (
          <div className="loading">
            <div className="spinner" />
          </div>
        ) : logs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📊</div>
            <p>No audit logs available yet.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Key</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatDate(log.created_at)}</td>
                    <td>{log.user}</td>
                    <td>
                      <span className={getBadgeClass(log.action)}>
                        {log.action}
                      </span>
                    </td>
                    <td>
                      <code>{log.key_exact || log.key_pattern || '-'}</code>
                    </td>
                    <td>{log.ip_address || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuditPage;
