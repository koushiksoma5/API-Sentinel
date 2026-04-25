import React, { useState, useEffect, useCallback } from 'react';
import {
    History, Search, ChevronLeft, ChevronRight, ShieldBan, Clock,
    Unlock, ExternalLink, Filter, RefreshCw, AlertTriangle
} from 'lucide-react';

const API_BASE = '/dashboard/api';

export default function TokenHistory() {
    const [activeTab, setActiveTab] = useState('logs');
    const [logs, setLogs] = useState({ data: [], total: 0, page: 1, total_pages: 0 });
    const [blockedTokens, setBlockedTokens] = useState([]);
    const [loading, setLoading] = useState(false);

    // Filters
    const [searchToken, setSearchToken] = useState('');
    const [searchIP, setSearchIP] = useState('');
    const [page, setPage] = useState(1);
    const limit = 15;

    const fetchLogs = useCallback(async (isBackground = false) => {
        if (!isBackground) setLoading(true);
        try {
            const params = new URLSearchParams({ page, limit });
            if (searchToken) params.set('token', searchToken);
            if (searchIP) params.set('ip', searchIP);
            const res = await fetch(`${API_BASE}/logs?${params}`);
            const data = await res.json();
            setLogs(data);
        } catch (e) {
            console.error('Error fetching logs:', e);
        }
        if (!isBackground) setLoading(false);
    }, [page, searchToken, searchIP]);

    const fetchBlockedTokens = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE}/blocked-tokens`);
            const data = await res.json();
            setBlockedTokens(data.data || []);
        } catch (e) {
            console.error('Error fetching blocked tokens:', e);
        }
    }, []);

    useEffect(() => {
        fetchLogs();
        fetchBlockedTokens();
        
        // Auto-refresh mechanism for real-time history monitoring
        const interval = setInterval(() => {
            fetchLogs(true);
            fetchBlockedTokens();
        }, 1500);
        return () => clearInterval(interval);
    }, [fetchLogs, fetchBlockedTokens]);

    const handleUnblock = async (token) => {
        if (!window.confirm(`Unblock token "${token.substring(0, 30)}..."?`)) return;
        try {
            const res = await fetch(`${API_BASE}/unblock/${encodeURIComponent(token)}`, { method: 'POST' });
            if (res.ok) {
                fetchBlockedTokens();
            } else {
                const err = await res.json();
                alert(err.detail || 'Failed to unblock.');
            }
        } catch (e) {
            alert('Network error.');
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        setPage(1);
        fetchLogs();
    };

    return (
        <div className="space-y-6 animate-fade-up">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-3">
                        <History className="w-7 h-7 text-blue-400" />
                        Token Audit History
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                        Review API logs and manage blocked tokens
                    </p>
                </div>
                <button
                    onClick={() => { fetchLogs(); fetchBlockedTokens(); }}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-600 rounded-lg text-sm font-medium transition-colors border border-slate-600"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
            </div>

            {/* Tab Switcher */}
            <div className="flex gap-1 bg-white rounded-lg p-1 border border-slate-200 w-fit">
                <TabButton active={activeTab === 'logs'} onClick={() => setActiveTab('logs')} icon={<Clock className="w-4 h-4" />} label="API Logs" count={logs.total} />
                <TabButton active={activeTab === 'blocked'} onClick={() => setActiveTab('blocked')} icon={<ShieldBan className="w-4 h-4" />} label="Blocked Tokens" count={blockedTokens.length} />
            </div>

            {/* API Logs Tab */}
            {activeTab === 'logs' && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                    {/* Search Bar */}
                    <form onSubmit={handleSearch} className="p-4 border-b border-slate-200 flex flex-wrap gap-3 items-center bg-white/80">
                        <div className="flex items-center gap-2 bg-slate-100 rounded-lg px-3 py-2 border border-slate-200 flex-1 min-w-[200px]">
                            <Search className="w-4 h-4 text-slate-500" />
                            <input
                                type="text"
                                placeholder="Filter by token..."
                                value={searchToken}
                                onChange={(e) => setSearchToken(e.target.value)}
                                className="bg-transparent outline-none text-sm text-slate-900 placeholder-slate-500 w-full"
                            />
                        </div>
                        <div className="flex items-center gap-2 bg-slate-100 rounded-lg px-3 py-2 border border-slate-200 flex-1 min-w-[200px]">
                            <Filter className="w-4 h-4 text-slate-500" />
                            <input
                                type="text"
                                placeholder="Filter by IP..."
                                value={searchIP}
                                onChange={(e) => setSearchIP(e.target.value)}
                                className="bg-transparent outline-none text-sm text-slate-900 placeholder-slate-500 w-full"
                            />
                        </div>
                        <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition-colors">
                            Search
                        </button>
                    </form>

                    {/* Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                                    <th className="text-left px-4 py-3 font-medium">Timestamp</th>
                                    <th className="text-left px-4 py-3 font-medium">Token</th>
                                    <th className="text-left px-4 py-3 font-medium">IP Address</th>
                                    <th className="text-left px-4 py-3 font-medium">Endpoint</th>
                                    <th className="text-left px-4 py-3 font-medium">Method</th>
                                    <th className="text-right px-4 py-3 font-medium">Response (ms)</th>
                                    <th className="text-center px-4 py-3 font-medium">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/50">
                                {logs.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="text-center py-12 text-slate-500">
                                            {loading ? 'Loading...' : 'No API logs found. Run the traffic simulator to generate data.'}
                                        </td>
                                    </tr>
                                ) : (
                                    logs.data.map((log) => (
                                        <tr key={log.id} className="table-row-hover transition-colors">
                                            <td className="px-4 py-3 text-slate-500 text-xs font-mono whitespace-nowrap">
                                                {log.timestamp ? new Date(log.timestamp).toLocaleString() : '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded truncate inline-block max-w-[180px]">
                                                    {log.token}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-slate-700 font-mono text-xs">{log.ip_address}</td>
                                            <td className="px-4 py-3 text-indigo-400 font-mono text-xs">{log.endpoint}</td>
                                            <td className="px-4 py-3">
                                                <span className={`text-xs font-bold px-2 py-0.5 rounded ${log.method === 'GET' ? 'bg-emerald-500/10 text-emerald-400' :
                                                        log.method === 'POST' ? 'bg-blue-500/10 text-blue-400' :
                                                            'bg-slate-500/10 text-slate-500'
                                                    }`}>{log.method}</span>
                                            </td>
                                            <td className="px-4 py-3 text-right text-slate-700 font-mono text-xs">{log.response_time}</td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`text-xs font-bold px-2 py-0.5 rounded ${log.status_code < 300 ? 'bg-emerald-500/10 text-emerald-400' :
                                                        log.status_code < 400 ? 'bg-amber-500/10 text-amber-400' :
                                                            'bg-rose-500/10 text-rose-400'
                                                    }`}>{log.status_code}</span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {logs.total_pages > 1 && (
                        <div className="flex items-center justify-between p-4 border-t border-slate-200">
                            <span className="text-xs text-slate-500">
                                Page {logs.page} of {logs.total_pages} ({logs.total} total records)
                            </span>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    disabled={page <= 1}
                                    className="p-2 rounded-lg bg-slate-100 hover:bg-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
                                    onClick={() => setPage(p => Math.min(logs.total_pages, p + 1))}
                                    disabled={page >= logs.total_pages}
                                    className="p-2 rounded-lg bg-slate-100 hover:bg-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Blocked Tokens Tab */}
            {activeTab === 'blocked' && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                                    <th className="text-left px-4 py-3 font-medium">Token</th>
                                    <th className="text-left px-4 py-3 font-medium">Reason</th>
                                    <th className="text-center px-4 py-3 font-medium">Severity</th>
                                    <th className="text-left px-4 py-3 font-medium">Blocked At</th>
                                    <th className="text-left px-4 py-3 font-medium">Expires At</th>
                                    <th className="text-center px-4 py-3 font-medium">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/50">
                                {blockedTokens.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="text-center py-12 text-slate-500">
                                            <ShieldBan className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                            No blocked tokens. The network is clean.
                                        </td>
                                    </tr>
                                ) : (
                                    blockedTokens.map((t) => (
                                        <tr key={t.id} className="table-row-hover transition-colors">
                                            <td className="px-4 py-3">
                                                <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded truncate inline-block max-w-[220px]">
                                                    {t.token}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-slate-700 text-xs max-w-[250px]">{t.reason}</td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`text-xs font-bold px-2 py-0.5 rounded uppercase ${t.severity === 'high' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                                                        t.severity === 'medium' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                                                            'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                                                    }`}>{t.severity}</span>
                                            </td>
                                            <td className="px-4 py-3 text-slate-500 text-xs font-mono whitespace-nowrap">
                                                {t.blocked_at ? new Date(t.blocked_at).toLocaleString() : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-slate-500 text-xs font-mono whitespace-nowrap">
                                                {t.expires_at ? new Date(t.expires_at).toLocaleString() : 'Never'}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <button
                                                    onClick={() => handleUnblock(t.token)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 rounded-lg text-xs font-medium transition-colors border border-emerald-500/30"
                                                >
                                                    <Unlock className="w-3 h-3" />
                                                    Unblock
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}


function TabButton({ active, onClick, icon, label, count }) {
    return (
        <button
            onClick={onClick}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${active
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
        >
            {icon}
            {label}
            {count > 0 && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full ${active ? 'bg-white/20' : 'bg-slate-100'
                    }`}>{count}</span>
            )}
        </button>
    );
}
