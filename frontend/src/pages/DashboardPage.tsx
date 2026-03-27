import React, { useEffect, useState } from 'react';
import api from '../api';

type RedisStats = {
    used_memory_human: string;
    connected_clients: number;
    uptime_days: number;
    keyspace_hits: number;
    keyspace_misses: number;
    redis_version: string;
    total_connections_received: number;
    instantaneous_ops_per_sec: number;
};

type Environment = {
    id: string;
    name: string;
    default_db: number;
};

const DashboardPage: React.FC = () => {
    const [stats, setStats] = useState<RedisStats | null>(null);
    const [loading, setLoading] = useState(false);
    const [environments, setEnvironments] = useState<Environment[]>([]);
    const [selectedEnv, setSelectedEnv] = useState<string>('qa');

    useEffect(() => {
        // Load environments
        const fetchEnvironments = async () => {
            try {
                const resp = await api.get('/redis/environments/');
                setEnvironments(resp.data.environments);
                if (resp.data.environments.length > 0) {
                    setSelectedEnv(resp.data.environments[0].id);
                }
            } catch (err) {
                console.error('Error loading environments:', err);
            }
        };
        fetchEnvironments();
    }, []);

    useEffect(() => {
        const fetchStats = async () => {
            if (!selectedEnv) return;
            setLoading(true);
            try {
                const resp = await api.get('/redis/stats/', {
                    params: { environment: selectedEnv }
                });
                setStats(resp.data);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        }
        fetchStats();

        // Auto refresh every 15s
        const interval = setInterval(fetchStats, 15000);
        return () => clearInterval(interval);
    }, [selectedEnv]);

    if (!stats && loading) return <div className="loading"><div className="spinner" /></div>;
    if (!stats && !loading) return <div className="empty-state">No data</div>;

    const hitRate = stats ? (stats.keyspace_hits / (stats.keyspace_hits + stats.keyspace_misses || 1)) * 100 : 0;

    return (
        <div>
            <div className="page-header">
                <div className="page-eyebrow">Dashboard</div>
                <h2 className="page-title">General Overview</h2>
                <p className="page-subtitle">Real-time status of your Redis instance</p>
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 500, marginRight: '0.5rem' }}>Environment:</label>
                <select
                    value={selectedEnv}
                    onChange={e => setSelectedEnv(e.target.value)}
                    className="form-input"
                    style={{ width: '200px' }}
                >
                    {environments.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-label">Used Memory</div>
                    <div className="stat-value" style={{ color: 'var(--primary)' }}>{stats?.used_memory_human}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Connected Clients</div>
                    <div className="stat-value">{stats?.connected_clients}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Hit Rate</div>
                    <div className="stat-value">
                        {hitRate.toFixed(1)}%
                    </div>
                    <div style={{ height: '4px', background: '#f3f4f6', borderRadius: '2px', marginTop: '0.5rem', width: '100%' }}>
                        <div style={{ height: '100%', background: hitRate > 80 ? '#10b981' : '#f59e0b', width: `${hitRate}%`, borderRadius: '2px' }}></div>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Direct Ops / sec</div>
                    <div className="stat-value">{stats?.instantaneous_ops_per_sec}</div>
                </div>
            </div>

            <div className="split">
                <div className="card">
                    <div className="card-header"><h3 className="card-title">System Information</h3></div>
                    <table className="table">
                        <tbody>
                            <tr>
                                <td style={{ color: 'var(--text-secondary)' }}>Redis Version</td>
                                <td style={{ fontWeight: 500 }}>{stats?.redis_version}</td>
                            </tr>
                            <tr>
                                <td style={{ color: 'var(--text-secondary)' }}>Uptime</td>
                                <td style={{ fontWeight: 500 }}>{stats?.uptime_days} days</td>
                            </tr>
                            <tr>
                                <td style={{ color: 'var(--text-secondary)' }}>Total Connections</td>
                                <td style={{ fontWeight: 500 }}>{stats?.total_connections_received}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div className="card">
                    <div className="card-header"><h3 className="card-title">Performance</h3></div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1rem' }}>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                                <span>Hits</span>
                                <span style={{ fontWeight: 600 }}>{stats?.keyspace_hits}</span>
                            </div>
                            <div style={{ height: '6px', background: '#f3f4f6', borderRadius: '3px' }}>
                                <div style={{ height: '100%', background: '#10b981', width: '100%', borderRadius: '3px' }}></div>
                            </div>
                        </div>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                                <span>Misses</span>
                                <span style={{ fontWeight: 600 }}>{stats?.keyspace_misses}</span>
                            </div>
                            <div style={{ height: '6px', background: '#f3f4f6', borderRadius: '3px' }}>
                                <div style={{ height: '100%', background: '#ef4444', width: `${(stats?.keyspace_misses || 0) / ((stats?.keyspace_hits || 1) + (stats?.keyspace_misses || 0)) * 100}%`, borderRadius: '3px' }}></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DashboardPage;
