import React, { useState, useEffect } from 'react';
import api from '../api';
import { useSearchParams, useNavigate } from 'react-router-dom';

type Props = {
  onLogin: (token: string, user: { username: string; role: string }) => void;
};

const LoginPage: React.FC<Props> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    // Check for tokens in URL params (returned from backend redirect)
    const accessToken = searchParams.get('access_token');
    const refreshToken = searchParams.get('refresh_token');
    const userId = searchParams.get('user_id');
    const userRole = searchParams.get('role');
    const userName = searchParams.get('username');
    const urlError = searchParams.get('error');

    if (urlError) {
      const errorMap: Record<string, string> = {
        'domain_not_allowed': 'Domain not allowed for SSO login',
        'access_denied': 'User cancelled login'
      };

      setError(errorMap[urlError] || decodeURIComponent(urlError));
      navigate('/', { replace: true });
    } else if (accessToken && refreshToken && userId && userRole && userName) {
      onLogin(accessToken, { username: userName, role: userRole });
      navigate('/', { replace: true });
    }
  }, [searchParams, onLogin, navigate]);

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      // Get the Google Auth URL from backend
      const response = await api.get('/auth/google/login/');
      if (response.data.auth_url) {
        window.location.href = response.data.auth_url;
      } else {
        setError('Error initializing Google Login');
        setLoading(false);
      }
    } catch (err: any) {
      console.error('Google login error:', err);
      setError('Error connecting to authentication service');
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const resp = await api.post('/auth/token/', { username, password });
      const token = resp.data.access as string;
      const user = resp.data.user as { username: string; role: string };
      onLogin(token, user);
    } catch (err) {
      setError('Incorrect username or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">
            <svg
              width="120"
              height="40"
              viewBox="0 0 120 40"
              style={{ display: 'block', margin: '0 auto 20px', fill: '#d92b2f' }}
            >
              <rect width="40" height="40" rx="8" />
              <text x="50" y="28" fill="#333" fontSize="24" fontWeight="bold">Redis</text>
            </svg>
          </div>
          <h1 className="login-title">Redis Admin</h1>
          <p className="login-subtitle">
            Access the internal panel to query and audit your Redis instances.
          </p>
        </div>

        {/* Botón de Google Sign-In */}
        <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'center' }}>
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#fff',
              color: '#3c4043',
              border: '1px solid #dadce0',
              borderRadius: '4px',
              padding: '10px 24px',
              fontSize: '16px',
              fontWeight: 500,
              cursor: 'pointer',
              width: '100%',
              maxWidth: '320px',
              boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
              transition: 'background-color .3s, box-shadow .3s',
              height: '40px'
            }}
          >
            <img
              src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
              alt="Google logo"
              style={{ width: '18px', height: '18px', marginRight: '10px' }}
            />
            Sign in with Google
          </button>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          margin: '20px 0',
          color: '#666'
        }}>
          <div style={{ flex: 1, height: '1px', background: '#ddd' }}></div>
          <span style={{ padding: '0 15px', fontSize: '14px' }}>or continue with</span>
          <div style={{ flex: 1, height: '1px', background: '#ddd' }}></div>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              className="form-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="your.username"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="form-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          {error && <div className="error-message">⚠️ {error}</div>}
          <button
            type="submit"
            className="btn-login"
            disabled={loading || !username || !password}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
