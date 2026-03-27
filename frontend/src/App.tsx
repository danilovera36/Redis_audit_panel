import React, { useState } from 'react';
import LoginPage from './pages/LoginPage';
import KeysPage from './pages/KeysPage';
import AuditPage from './pages/AuditPage';
import DashboardPage from './pages/DashboardPage';
import { setAuthToken } from './api';
import Layout from './components/Layout';

type UserInfo = {
  username: string;
  role: string;
};

const App: React.FC = () => {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [page, setPage] = useState<'keys' | 'audit' | 'dashboard'>('dashboard');

  const handleLogin = (token: string, userInfo: UserInfo) => {
    setAuthToken(token);
    setUser(userInfo);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
  };

  if (!user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <Layout user={user} onLogout={handleLogout} page={page} onNavigate={setPage}>
      {page === 'dashboard' && <DashboardPage />}
      {page === 'keys' && <KeysPage user={user} />}
      {page === 'audit' && <AuditPage user={user} />}
    </Layout>
  );
};

export default App;
