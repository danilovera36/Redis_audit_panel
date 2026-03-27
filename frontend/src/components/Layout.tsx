import React from 'react';

type UserInfo = {
  username: string;
  role: string;
};

type Props = {
  user: UserInfo;
  onLogout: () => void;
  page: 'keys' | 'audit' | 'dashboard';
  onNavigate: (page: 'keys' | 'audit' | 'dashboard') => void;
  children: React.ReactNode;
};

const Layout: React.FC<Props> = ({ user, onLogout, page, onNavigate, children }) => {
  const getInitials = (name: string) => name.substring(0, 2).toUpperCase();

  const getRoleLabel = (role: string) => {
    const labels: Record<string, string> = {
      admin: 'Admin',
      support_readonly: 'Read only',
      support_write: 'Support',
    };
    return labels[role] || role;
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-logo">
            <svg width="30" height="30" viewBox="0 0 40 40" style={{ fill: '#d92b2f', marginRight: '10px' }}>
              <rect width="40" height="40" rx="4" />
              <text x="12" y="28" fill="#fff" fontSize="24" fontWeight="bold">R</text>
            </svg>
            <span className="app-logo-text">Redis Admin</span>
          </div>
          <div className="app-header-right">
            <div className="user-badge">
              <div className="user-avatar">{getInitials(user.username)}</div>
              <div className="user-info">
                <div className="user-name">{user.username}</div>
                <div className="user-role">{getRoleLabel(user.role)}</div>
              </div>
            </div>
            <button className="btn-logout" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <nav className="app-nav">
        <div className="app-nav-inner">
          <button
            className={`nav-btn ${page === 'dashboard' ? 'active' : ''}`}
            onClick={() => onNavigate('dashboard')}
          >
            📈 Dashboard
          </button>
          <button
            className={`nav-btn ${page === 'keys' ? 'active' : ''}`}
            onClick={() => onNavigate('keys')}
          >
            🔑 Keys
          </button>
          {user.role === 'admin' && (
            <button
              className={`nav-btn ${page === 'audit' ? 'active' : ''}`}
              onClick={() => onNavigate('audit')}
            >
              📊 Audit Logs
            </button>
          )}
        </div>
      </nav>

      <main className="app-main">{children}</main>
    </div>
  );
};

export default Layout;
