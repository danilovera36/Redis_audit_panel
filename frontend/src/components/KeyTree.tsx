import React, { useState, useMemo } from 'react';
import { buildKeyTree, obfuscateKey, treeNodeToArray, TreeNode } from '../utils/keyUtils';

type Props = {
  keys: string[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onDelete?: (key: string) => void;
  userRole: string;
};

const KeyTree: React.FC<Props> = ({ keys, selectedKey, onSelect, onDelete, userRole }) => {
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');

  // Filter keys if search is active
  const filteredKeys = useMemo(() => {
    if (!searchTerm.trim()) return keys;
    const term = searchTerm.toLowerCase();
    return keys.filter(key => key.toLowerCase().includes(term));
  }, [keys, searchTerm]);

  const filteredTree = useMemo(() => {
    if (filteredKeys.length === 0) return null;
    return buildKeyTree(filteredKeys);
  }, [filteredKeys]);

  const toggleExpand = (path: string) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const renderTreeNode = (node: TreeNode, depth: number = 0, parentPath: string = ''): React.ReactNode => {
    const currentPath = parentPath ? `${parentPath}:${node.name}` : node.name;
    const isExpanded = expandedPaths.has(currentPath);
    const hasChildren = node.children.size > 0;
    const childrenArray = treeNodeToArray(node);
    const shouldObfuscate = userRole === 'support_readonly';
    const displayName = shouldObfuscate && node.isLeaf && node.key
      ? obfuscateKey(node.key, userRole)
      : node.name;

    // If it's a leaf (complete key), render as clickable key
    if (node.isLeaf && node.key) {
      const obfuscatedKey = shouldObfuscate ? obfuscateKey(node.key, userRole) : node.key;
      const isSelected = selectedKey === node.key;
      const fullKey = node.key;

      return (
        <div
          key={node.key}
          style={{
            paddingLeft: `${depth * 1.2}rem`,
            paddingTop: '0.35rem',
            paddingBottom: '0.35rem',
            paddingRight: '0.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            backgroundColor: isSelected ? '#fef2f2' : 'transparent',
            cursor: 'pointer',
            borderRadius: '6px',
            marginLeft: `${depth * 0.3}rem`,
            marginBottom: '0.1rem',
            transition: 'background-color 0.15s ease',
          }}
          onClick={() => onSelect(fullKey)}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = isSelected ? '#fee2e2' : '#f9fafb';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = isSelected ? '#fef2f2' : 'transparent';
          }}
        >
          <span style={{ fontSize: '0.8rem', color: '#6b7280', flexShrink: 0 }}>📄</span>
          <code
            style={{
              fontSize: '0.82rem',
              fontFamily: 'monospace',
              color: isSelected ? '#dc2626' : '#374151',
              flex: 1,
              wordBreak: 'break-all',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            title={shouldObfuscate ? `Obfuscated key. Original: ${fullKey}` : fullKey}
          >
            {obfuscatedKey}
          </code>
          <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
            <button
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(fullKey);
              }}
            >
              View
            </button>
            {onDelete && (
              <button
                className="btn btn-danger"
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(fullKey);
              }}
              >
                🗑️
              </button>
            )}
          </div>
        </div>
      );
    }

    // If it's an intermediate node with children
    if (hasChildren) {
      return (
        <div key={currentPath}>
          <div
            style={{
              paddingLeft: `${depth * 1.2}rem`,
              paddingTop: '0.4rem',
              paddingBottom: '0.4rem',
              paddingRight: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              borderRadius: '6px',
              marginLeft: `${depth * 0.3}rem`,
              marginBottom: '0.15rem',
              transition: 'background-color 0.15s ease',
            }}
            onClick={() => toggleExpand(currentPath)}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f3f4f6';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <span style={{ fontSize: '0.85rem', color: '#6b7280', flexShrink: 0 }}>
              {isExpanded ? '📂' : '📁'}
            </span>
            <span
              style={{
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#374151',
                flex: 1,
              }}
            >
              {displayName}
            </span>
            <span style={{ fontSize: '0.7rem', color: '#9ca3af', flexShrink: 0 }}>
              ({childrenArray.length})
            </span>
          </div>
          {isExpanded && (
            <div style={{ marginLeft: '0.5rem' }}>
              {childrenArray.map(child => renderTreeNode(child, depth + 1, currentPath))}
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  if (!filteredTree || keys.length === 0) {
    return (
      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="empty-state">
          <div className="empty-state-icon">🔍</div>
          <p>No keys found for the current pattern.</p>
        </div>
      </div>
    );
  }

  const childrenArray = treeNodeToArray(filteredTree);

  return (
    <div className="card" style={{ marginTop: '1rem' }}>
      <div className="card-header">
        <h3 className="card-title">Key Structure</h3>
        <span className="badge badge-primary">{filteredKeys.length} keys</span>
      </div>

      {/* Search bar inside the tree */}
      <div style={{ marginBottom: '1rem', marginTop: '0.5rem' }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search in keys..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ width: '100%', fontSize: '0.8rem' }}
        />
      </div>

      {/* Expand/collapse all buttons */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', fontSize: '0.75rem' }}>
        <button
          className="btn btn-secondary"
          style={{ padding: '0.35rem 0.7rem', fontSize: '0.75rem' }}
          onClick={() => {
            // Expand all nodes up to a certain level
            const allPaths = new Set<string>();
            const collectPaths = (node: TreeNode, path: string = '') => {
              const currentPath = path ? `${path}:${node.name}` : node.name;
              if (node.children.size > 0) {
                allPaths.add(currentPath);
                treeNodeToArray(node).forEach(child => {
                  collectPaths(child, currentPath);
                });
              }
            };
            childrenArray.forEach(child => collectPaths(child));
            setExpandedPaths(allPaths);
          }}
        >
          Expand All
        </button>
        <button
          className="btn btn-secondary"
          style={{ padding: '0.35rem 0.7rem', fontSize: '0.75rem' }}
          onClick={() => setExpandedPaths(new Set())}
        >
          Collapse All
        </button>
      </div>

      <div
        style={{
          maxHeight: '600px',
          overflowY: 'auto',
          border: '1px solid var(--border-subtle)',
          borderRadius: '12px',
          padding: '0.75rem',
          backgroundColor: '#fafafa',
        }}
      >
        {childrenArray.length > 0 ? (
          childrenArray.map(child => renderTreeNode(child, 0))
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#9ca3af', fontSize: '0.85rem' }}>
            No keys matching search
          </div>
        )}
      </div>

      {userRole === 'support_readonly' && (
        <div style={{ marginTop: '0.75rem', padding: '0.75rem', backgroundColor: '#fef2f2', borderRadius: '8px', fontSize: '0.75rem', color: '#991b1b' }}>
          🔒 <strong>Read-only mode:</strong> Keys are obfuscated for security.
        </div>
      )}
    </div>
  );
};

export default KeyTree;
