import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    AreaChart, Area, PieChart, Pie, Cell
} from 'recharts';
import { Activity, ShieldBan, Users, AlertOctagon, TrendingUp, Zap, BarChart3 } from 'lucide-react';
import AlertToast from '../components/AlertToast';
import ThreatTimeline from '../components/ThreatTimeline';

const SEVERITY_COLORS = {
    high: '#f43f5e',
    medium: '#f59e0b',
    low: '#3b82f6',
};

export default function Dashboard() {
    const [stats, setStats] = useState({
        total_requests: 0,
        blocked_tokens: 0,
        active_tokens: 0,
        requests_per_second: 0,
        alerts: [],
        threat_breakdown: { high: 0, medium: 0, low: 0 }
    });

    const [trafficData, setTrafficData] = useState([]);
    const [wsStatus, setWsStatus] = useState('connecting');
    const [toastAlerts, setToastAlerts] = useState([]);
    const [threatTimeline, setThreatTimeline] = useState([]);
    const toastIdRef = useRef(0);

    // Fetch initial threat timeline
    useEffect(() => {
        fetch('/dashboard/api/threat-timeline?limit=20')
            .then(r => r.json())
            .then(data => setThreatTimeline(data.data || []))
            .catch(() => { });
    }, []);

    const dismissToast = useCallback((id) => {
        setToastAlerts(prev => prev.filter(a => a.id !== id));
    }, []);

    useEffect(() => {
        let ws = null;
        let reconnectTimer = null;

        const connectWebSocket = () => {
            let wsUrl;
            if (import.meta.env.VITE_API_URL) {
                let baseUrl = import.meta.env.VITE_API_URL.replace(/^http/, 'ws');
                if (baseUrl.endsWith('/')) baseUrl = baseUrl.slice(0, -1);
                wsUrl = `${baseUrl}/dashboard/ws/stats`;
            } else {
                const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
                wsUrl = `${protocol}//${window.location.host}/dashboard/ws/stats`;
            }
            ws = new WebSocket(wsUrl);

            ws.onopen = () => {
                setWsStatus('connected');
            };

            ws.onmessage = (event) => {
                const msg = JSON.parse(event.data);

                if (msg.type === 'stats_update') {
                    const data = msg.data;
                    setStats(data);

                    const now = new Date().toLocaleTimeString('en-US', {
                        hour12: false, hour: 'numeric', minute: 'numeric', second: 'numeric'
                    });
                    setTrafficData(prev => {
                        const newData = [...prev, { time: now, requests: data.requests_per_second }];
                        if (newData.length > 30) newData.shift();
                        return newData;
                    });
                }

                if (msg.type === 'threat_event') {
                    const event = msg.data;
                    toastIdRef.current += 1;
                    const toastAlert = { ...event, id: toastIdRef.current };

                    setToastAlerts(prev => [toastAlert, ...prev].slice(0, 5));
                    setThreatTimeline(prev => [event, ...prev].slice(0, 30));
                }
            };

            ws.onclose = () => {
                setWsStatus('disconnected');
                reconnectTimer = setTimeout(connectWebSocket, 3000);
            };

            ws.onerror = () => {
                setWsStatus('error');
                ws.close();
            };
        };

        connectWebSocket();

        return () => {
            if (reconnectTimer) clearTimeout(reconnectTimer);
            if (ws) { ws.onclose = null; ws.close(); }
        };
    }, []);

    const pieData = [
        { name: 'High', value: stats.threat_breakdown?.high || 0, color: SEVERITY_COLORS.high },
        { name: 'Medium', value: stats.threat_breakdown?.medium || 0, color: SEVERITY_COLORS.medium },
        { name: 'Low', value: stats.threat_breakdown?.low || 0, color: SEVERITY_COLORS.low },
    ].filter(d => d.value > 0);

    return (
        <div className="space-y-6 animate-fade-up">

            {/* Real-time Alert Toasts */}
            <AlertToast alerts={toastAlerts} onDismiss={dismissToast} />

            {/* Top Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <MetricCard
                    title="Total Requests"
                    value={stats.total_requests.toLocaleString()}
                    icon={<Activity className="w-6 h-6" />}
                    color="text-blue-400"
                    gradient="from-blue-500/10 to-blue-500/5"
                />
                <MetricCard
                    title="Active Tokens"
                    value={stats.active_tokens}
                    icon={<Users className="w-6 h-6" />}
                    color="text-emerald-400"
                    gradient="from-emerald-500/10 to-emerald-500/5"
                />
                <MetricCard
                    title="Requests / sec"
                    value={stats.requests_per_second}
                    icon={<TrendingUp className="w-6 h-6" />}
                    color="text-indigo-400"
                    gradient="from-indigo-500/10 to-indigo-500/5"
                />
                <MetricCard
                    title="Blocked Tokens"
                    value={stats.blocked_tokens}
                    icon={<ShieldBan className="w-6 h-6" />}
                    color="text-rose-500"
                    gradient="from-rose-500/10 to-rose-500/5"
                    highlight
                />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Traffic Graph — 2/3 width */}
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-lg">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-semibold flex items-center gap-2">
                            <Activity className="w-5 h-5 text-indigo-400" /> Real-time Traffic
                        </h3>
                        <WsStatusBadge status={wsStatus} />
                    </div>
                    <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={trafficData}>
                                <defs>
                                    <linearGradient id="colorReq" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#818cf8" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                                <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickMargin={10} />
                                <YAxis stroke="#64748b" fontSize={11} tickMargin={10} />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: '#ffffff', borderColor: '#e2e8f0',
                                        color: '#0f172a', borderRadius: '0.5rem', fontSize: '13px'
                                    }}
                                    itemStyle={{ color: '#818cf8' }}
                                />
                                <Area type="monotone" dataKey="requests" stroke="#818cf8" strokeWidth={2.5}
                                    fillOpacity={1} fill="url(#colorReq)" dot={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Threat Severity Breakdown — 1/3 width */}
                <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-lg">
                    <h3 className="text-lg font-semibold flex items-center gap-2 mb-4">
                        <BarChart3 className="w-5 h-5 text-purple-400" /> Threat Breakdown
                    </h3>
                    {pieData.length > 0 ? (
                        <>
                            <div className="h-48 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={pieData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={50}
                                            outerRadius={80}
                                            paddingAngle={4}
                                            dataKey="value"
                                        >
                                            {pieData.map((entry, index) => (
                                                <Cell key={index} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: '#ffffff', borderColor: '#e2e8f0',
                                                color: '#0f172a', borderRadius: '0.5rem', fontSize: '13px'
                                            }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="flex justify-center gap-4 mt-2">
                                {pieData.map((d) => (
                                    <div key={d.name} className="flex items-center gap-1.5 text-xs">
                                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                                        <span className="text-slate-500">{d.name}</span>
                                        <span className="font-bold text-slate-900">{d.value}</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="h-48 flex items-center justify-center text-slate-500 text-sm">
                            <div className="text-center">
                                <Zap className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                No threats detected yet
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Threat Timeline + Recent Alerts side by side */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Threat Timeline */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                    <div className="p-4 border-b border-slate-200">
                        <h3 className="text-lg font-semibold flex items-center gap-2 text-purple-400">
                            <Zap className="w-5 h-5" /> Threat Timeline
                        </h3>
                    </div>
                    <div className="p-4 max-h-96 overflow-y-auto">
                        <ThreatTimeline events={threatTimeline} />
                    </div>
                </div>

                {/* Recent Alerts (from DB) */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                    <div className="p-4 border-b border-slate-200">
                        <h3 className="text-lg font-semibold flex items-center gap-2 text-rose-400">
                            <AlertOctagon className="w-5 h-5" /> Active Blocked Tokens
                        </h3>
                    </div>
                    <div className="p-0 max-h-96 overflow-y-auto">
                        {stats.alerts.length === 0 ? (
                            <div className="p-8 text-center text-slate-500">
                                <ShieldBan className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                No active threats. Network is secure.
                            </div>
                        ) : (
                            <ul className="divide-y divide-slate-200/50">
                                {stats.alerts.map((alert, idx) => (
                                    <li key={idx} className="p-4 hover:bg-slate-100/30 transition-colors flex items-start gap-4">
                                        <div className={`p-2 rounded-full mt-1 ${alert.severity === 'high' ? 'bg-rose-500/20 text-rose-500' :
                                            alert.severity === 'medium' ? 'bg-amber-500/20 text-amber-500' :
                                                'bg-slate-500/20 text-slate-500'
                                            }`}>
                                            <ShieldBan className="w-4 h-4" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-start">
                                                <p className="font-medium text-slate-900 text-sm">{alert.reason}</p>
                                                <span className="text-xs text-slate-500 whitespace-nowrap ml-2">
                                                    {new Date(alert.timestamp).toLocaleTimeString()}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-xs font-mono text-slate-500 bg-slate-100 rounded px-2 py-1 inline-block truncate max-w-full">
                                                {alert.token}
                                            </p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>

        </div>
    );
}


function MetricCard({ title, value, icon, color, gradient, highlight }) {
    return (
        <div className={`rounded-xl border p-5 flex items-center gap-4 transition-all duration-300 hover:scale-[1.02] ${highlight
            ? 'bg-rose-500/10 border-rose-500/30 shadow-[0_0_20px_rgba(244,63,94,0.1)]'
            : `bg-gradient-to-br ${gradient} border-slate-200 shadow-lg`
            }`}>
            <div className={`p-3 rounded-xl bg-slate-100/80 shadow-inner ${color}`}>
                {icon}
            </div>
            <div>
                <p className="text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">{title}</p>
                <p className="text-2xl font-bold">{value}</p>
            </div>
        </div>
    );
}


function WsStatusBadge({ status }) {
    const config = {
        connected: { bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', dot: 'bg-emerald-400', label: 'Live' },
        connecting: { bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20', dot: 'bg-amber-400 animate-pulse', label: 'Connecting...' },
        disconnected: { bg: 'bg-rose-500/10 text-rose-400 border-rose-500/20', dot: 'bg-rose-400', label: 'Reconnecting...' },
        error: { bg: 'bg-rose-500/10 text-rose-400 border-rose-500/20', dot: 'bg-rose-400', label: 'Error' },
    };
    const c = config[status] || config.error;
    return (
        <div className={`px-3 py-1 rounded-full text-xs font-medium border flex items-center gap-2 ${c.bg}`}>
            <span className="relative flex h-2 w-2">
                {status === 'connected' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${c.dot}`} />
            </span>
            {c.label}
        </div>
    );
}
