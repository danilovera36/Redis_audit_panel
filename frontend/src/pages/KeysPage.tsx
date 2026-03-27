
import React, { useEffect, useState, useCallback } from 'react';
import api from '../api';
import KeyFormatsHelp from '../components/KeyFormatsHelp';
import KeyTree from '../components/KeyTree';
import { obfuscateValue } from '../utils/keyUtils';

type Props = {
  user: { username: string; role: string };
};

type Environment = {
  id: string;
  name: string;
  default_db: number;
};

type KeyDetail = {
  value?: string;
  size?: number;
  type?: string;
  ttl?: number;
  environment?: string;
  db?: number;
  error?: string;
  [key: string]: any;
};

const KeysPage: React.FC<Props> = ({ user }) => {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [selectedEnv, setSelectedEnv] = useState<string>('qa');
  const [selectedDb, setSelectedDb] = useState<number>(0);

  // Default pattern is more specific to save resources (avoids full * SCAN)
  const [pattern, setPattern] = useState<string>('*:*');
  const [keys, setKeys] = useState<string[]>([]);
  const [cursor, setCursor] = useState<number>(0);

  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [keyDetail, setKeyDetail] = useState<KeyDetail | null>(null);

  // Edit State
  const [editMode, setEditMode] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);

  const canDelete = user.role === 'admin' || user.role === 'support_write';

  // Load available environments
  useEffect(() => {
    const fetchEnvironments = async () => {
      try {
        const resp = await api.get('/redis/environments/');
        setEnvironments(resp.data.environments);
        // If environments exist, select the first one by default and its DB
        if (resp.data.environments.length > 0) {
          const first = resp.data.environments[0];
          setSelectedEnv(first.id);
          setSelectedDb(first.default_db || 0);
        }
      } catch (err) {
        console.error('Error loading environments:', err);
      }
    };
    fetchEnvironments();
  }, []);

  const fetchKeys = useCallback(async (reset = true) => {
    const isLoadMore = !reset;
    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }

    try {
      const targetCursor = reset ? 0 : cursor;
      const resp = await api.get('/redis/keys/', {
        params: {
          pattern,
          environment: selectedEnv,
          db: selectedDb,
          cursor: targetCursor,
          count: 10000
        },
      });

      const newKeys = resp.data.keys;
      const newCursor = parseInt(resp.data.cursor);

      if (reset) {
        setKeys(newKeys);
      } else {
        // Avoid duplicates if Redis pagination returns overlap
        setKeys(prev => Array.from(new Set([...prev, ...newKeys])));
      }

      setCursor(newCursor);
    } catch (err) {
      console.error('Error fetching keys:', err);
      if (reset) setKeys([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [selectedEnv, selectedDb, pattern, cursor]);

  // When environment or DB changes, reset and search
  useEffect(() => {
    if (selectedEnv) {
      // Small delay could be added here for pattern debounce if needed
      // Currently searching directly
      fetchKeys(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEnv, selectedDb]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchKeys(true);
  }

  const fetchKeyDetail = async (key: string) => {
    setSelectedKey(key);
    // Reset edit state when changing key
    setEditMode(false);
    setEditValue('');

    try {
      const resp = await api.get(`/redis/key/${encodeURIComponent(key)}/`, {
        params: { environment: selectedEnv, db: selectedDb },
      });
      setKeyDetail(resp.data);
    } catch (err) {
      console.error('Error fetching key detail:', err);
      setKeyDetail({ error: 'Error loading detail' });
    }
  };

  const deleteKey = async (key: string) => {
    const envName = environments.find((e) => e.id === selectedEnv)?.name || selectedEnv;
    if (!window.confirm(`Delete key "${key}" in ${envName} DB ${selectedDb}?`)) return;
    try {
      await api.delete(`/redis/key/${encodeURIComponent(key)}/delete/`, {
        params: { environment: selectedEnv, db: selectedDb },
      });
      // Remove locally to avoid full reload
      setKeys(prev => prev.filter(k => k !== key));
      setSelectedKey(null);
      setKeyDetail(null);
    } catch (err) {
      console.error('Error deleting key:', err);
      alert('Error deleting key');
    }
  };

  const handleEditClick = () => {
    if (keyDetail) {
      setEditValue(keyDetail.value || '');
      setEditMode(true);
    }
  };

  const handleCancelEdit = () => {
    setEditMode(false);
    setEditValue('');
  };

  const handleSaveEdit = async () => {
    if (!selectedKey) return;
    setSaving(true);
    try {
      const resp = await api.put(`/redis/key/${encodeURIComponent(selectedKey)}/`,
        { value: editValue },
        { params: { environment: selectedEnv, db: selectedDb } }
      );
      // Update local detailed view
      setKeyDetail(prev => prev ? ({ ...prev, value: resp.data.value, size: resp.data.size }) : null);
      setEditMode(false);
    } catch (err) {
      console.error('Error saving key:', err);
      alert('Error saving value');
    } finally {
      setSaving(false);
    }
  };

  const currentEnvName = environments.find((e) => e.id === selectedEnv)?.name || 'N/A';

  const [showHelp, setShowHelp] = useState(false);

  // ... (existing code)

  return (
    <div className="page-container" style={{ maxWidth: '1200px' }}>
      {showHelp && <KeyFormatsHelp onClose={() => setShowHelp(false)} />}

      <div className="page-header">
        <div className="page-eyebrow">Viewer</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="page-title">Key Explorer</h2>
          <button className="btn btn-secondary" onClick={() => setShowHelp(true)}>
            ❓ Format Help
          </button>
        </div>
        <p className="page-subtitle">Search and manage keys in real-time (SCAN enabled)</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Current Environment</div>
          <div className="stat-value" style={{ fontSize: '1.2rem' }}>
            {currentEnvName} <span style={{ fontSize: '0.8rem', color: '#666' }}>DB {selectedDb}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Keys Loaded</div>
          <div className="stat-value">{keys.length} {cursor !== 0 && '+'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Search Pattern</div>
          <div className="stat-value" style={{ fontSize: '1rem' }}>
            {pattern}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Search Configuration</h3>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
          {/* Environment Selector */}
          <div>
            <label
              htmlFor="env-select"
              style={{
                display: 'block',
                fontSize: '0.8rem',
                fontWeight: 500,
                color: 'var(--text-secondary)',
                marginBottom: '0.35rem',
              }}
            >
              Environment
            </label>
            <select
              id="env-select"
              value={selectedEnv}
              onChange={(e) => setSelectedEnv(e.target.value)}
              className="form-input"
              style={{ width: '100%' }}
            >
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name}
                </option>
              ))}
            </select>
          </div>

          {/* DB Selector */}
          <div>
            <label
              htmlFor="db-select"
              style={{
                display: 'block',
                fontSize: '0.8rem',
                fontWeight: 500,
                color: 'var(--text-secondary)',
                marginBottom: '0.35rem',
              }}
            >
              Database Index (0-15)
            </label>
            <input
              id="db-select"
              type="number"
              min="0"
              max="15"
              value={selectedDb}
              onChange={(e) => setSelectedDb(Number(e.target.value))}
              className="form-input"
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <form className="search-bar" onSubmit={handleSearch}>
          <input
            className="search-input"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="Ex: user:*, session:*, *:* (default pattern)"
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Searching...' : 'Search'}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="loading">
          <div className="spinner" />
        </div>
      ) : (
        <div className="split">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <KeyTree
              keys={keys}
              selectedKey={selectedKey}
              onSelect={fetchKeyDetail}
              onDelete={canDelete ? deleteKey : undefined}
              userRole={user.role}
            />

            {cursor !== 0 ? (
              <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                <button
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', boxShadow: 'var(--shadow-md)' }}
                  onClick={() => fetchKeys(false)}
                  disabled={loadingMore}
                >
                  {loadingMore ? 'Loading...' : 'Load NEXT 10,000 keys'}
                </button>
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  More keys available in this environment (Cursor: {cursor})
                </div>
              </div>
            ) : keys.length > 0 && (
              <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                ✨ End of results for this pattern.
              </div>
            )}
          </div>

          {keyDetail && (
            <div className="detail-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>Key Detail</h3>
                {keyDetail.type === 'string' && canDelete && !editMode && (
                  <button className="btn btn-secondary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }} onClick={handleEditClick}>
                    ✏️ Edit
                  </button>
                )}
              </div>

              <div style={{ marginTop: '0.75rem', marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Location
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 500, marginTop: '0.2rem' }}>
                  {keyDetail.environment?.toUpperCase() || 'N/A'} &mdash; DB {keyDetail.db}
                </div>
              </div>

              <div style={{ marginTop: '0.75rem', marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Meta
                </div>
                <div style={{ fontSize: '0.85rem', marginTop: '0.2rem', display: 'flex', gap: '1rem' }}>
                  <span>TTL: <b>{keyDetail.ttl}</b></span>
                  <span>Type: <b>{keyDetail.type}</b></span>
                  <span>Size: <b>{keyDetail.size} bytes</b></span>
                </div>
              </div>

              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '1rem' }}>Value</div>

              {editMode ? (
                <div style={{ marginTop: '0.5rem' }}>
                  <textarea
                    className="form-input"
                    style={{ width: '100%', minHeight: '150px', fontFamily: 'monospace' }}
                    value={editValue}
                    onChange={e => setEditValue(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', justifyContent: 'flex-end' }}>
                    <button className="btn btn-secondary" onClick={handleCancelEdit} disabled={saving}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSaveEdit} disabled={saving}>
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              ) : (
                <pre>{user.role === 'support_readonly' ? obfuscateValue(keyDetail.value, user.role) : keyDetail.value}</pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default KeysPage;
