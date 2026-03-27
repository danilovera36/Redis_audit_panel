import React from 'react';

type Props = {
  keys: string[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onDelete?: (key: string) => void;
};

const KeyTable: React.FC<Props> = ({ keys, selectedKey, onSelect, onDelete }) => {
  if (keys.length === 0) {
    return (
      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="empty-state">
          <div className="empty-state-icon">🔍</div>
          <p>No keys found for the current pattern.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ marginTop: '1rem' }}>
      <div className="card-header">
        <h3 className="card-title">Results</h3>
        <span className="badge badge-primary">{keys.length} keys</span>
      </div>
      <div className="table-container" style={{ maxHeight: '600px', overflowY: 'auto' }}>
        <table className="table">
          <thead>
            <tr>
              <th>Key</th>
              <th style={{ width: '190px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => (
              <tr
                key={k}
                style={
                  selectedKey === k
                    ? { backgroundColor: '#fef2f2' }
                    : undefined
                }
              >
                <td>
                  <code>{k}</code>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.4rem 0.7rem', fontSize: '0.78rem' }}
                      onClick={() => onSelect(k)}
                    >
                      View
                    </button>
                    {onDelete && (
                      <button
                        className="btn btn-danger"
                        style={{ padding: '0.4rem 0.7rem', fontSize: '0.78rem' }}
                        onClick={() => onDelete(k)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default KeyTable;
