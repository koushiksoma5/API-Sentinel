import React, { useState, useEffect } from 'react';
import { Settings2, Gauge, Shield, Brain, Server, Database, Wifi, RefreshCw } from 'lucide-react';

const API_BASE = '/dashboard/api';

export default function Settings() {
    const [health, setHealth] = useState(null);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [healthRes, statsRes] = await Promise.all([
                fetch('/health').then(r => r.json()).catch(() => null),
                fetch(`${API_BASE}/stats`).then(r => r.json()).catch(() => null)
            ]);
            setHealth(healthRes);
            setStats(statsRes);
        } catch (e) {
            console.error('Error fetching settings data:', e);
        }
        setLoading(false);
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-3">
                        <Settings2 className="w-7 h-7 text-indigo-400" />
                        System Configuration
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">Detection thresholds, system health, and ML model information</p>
                </div>
                <button
                    onClick={fetchData}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-600 rounded-lg text-sm font-medium transition-colors border border-slate-600"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* Detection Thresholds */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                    <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-indigo-500/10 to-transparent">
                        <h3 className="text-lg font-semibold flex items-center gap-2 text-indigo-400">
                            <Gauge className="w-5 h-5" />
                            Watchtower Detection Thresholds
                        </h3>
                    </div>
                    <div className="p-5 space-y-4">
                        <ThresholdRow
                            label="Token Replay Detection"
                            description="Flag token used from multiple IPs"
                            value="> 2 unique IPs"
                            window="5 minutes"
                            severity="high"
                        />
                        <ThresholdRow
                            label="Rate Abuse Detection"
                            description="Flag excessive request frequency"
                            value="> 50 requests"
                            window="60 seconds"
                            severity="medium"
                        />
                        <ThresholdRow
                            label="Endpoint Scanning"
                            description="Flag rapid endpoint switching"
                            value="≥ 10 unique endpoints"
                            window="2 minutes"
                            severity="low"
                        />
                    </div>
                </div>

                {/* ShieldCore Defense Config */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                    <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-rose-500/10 to-transparent">
                        <h3 className="text-lg font-semibold flex items-center gap-2 text-rose-400">
                            <Shield className="w-5 h-5" />
                            ShieldCore Defense Rules
                        </h3>
                    </div>
                    <div className="p-5 space-y-4">
                        <DefenseRow
                            severity="High"
                            action="Full Block"
                            duration="30 minutes"
                            color="rose"
                        />
                        <DefenseRow
                            severity="Medium"
                            action="Throttle"
                            duration="30 min (5 req/min limit)"
                            color="amber"
                        />
                        <DefenseRow
                            severity="Low"
                            action="Log Only"
                            duration="No mitigation"
                            color="blue"
                        />
                    </div>
                </div>

                {/* ML Model Info */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                    <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-purple-500/10 to-transparent">
                        <h3 className="text-lg font-semibold flex items-center gap-2 text-purple-400">
                            <Brain className="w-5 h-5" />
                            ML Anomaly Detection Engine
                        </h3>
                    </div>
                    <div className="p-5 space-y-3">
                        <InfoRow label="Algorithm" value="Isolation Forest" />
                        <InfoRow label="Estimators" value="100 trees" />
                        <InfoRow label="Contamination Rate" value="5%" />
                        <InfoRow label="Training Data" value="1,000 synthetic samples" />
                        <InfoRow label="Features" value="req_freq, unique_ips, resp_time, endpoint_div" />
                        <InfoRow label="Anomaly Score" value="Negative = anomalous" />
                    </div>
                </div>

                {/* System Health */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                    <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-emerald-500/10 to-transparent">
                        <h3 className="text-lg font-semibold flex items-center gap-2 text-emerald-400">
                            <Server className="w-5 h-5" />
                            System Health
                        </h3>
                    </div>
                    <div className="p-5 space-y-3">
                        <StatusRow
                            label="FastAPI Backend"
                            status={health ? 'online' : 'unknown'}
                            icon={<Server className="w-4 h-4" />}
                        />
                        <StatusRow
                            label="PostgreSQL Database"
                            status={stats ? 'online' : 'unknown'}
                            icon={<Database className="w-4 h-4" />}
                        />
                        <StatusRow
                            label="Redis Cache"
                            status={stats ? 'online' : 'unknown'}
                            icon={<Database className="w-4 h-4" />}
                        />
                        <StatusRow
                            label="WebSocket Feed"
                            status="check dashboard"
                            icon={<Wifi className="w-4 h-4" />}
                        />
                        {stats && (
                            <>
                                <div className="border-t border-slate-200 pt-3 mt-3">
                                    <InfoRow label="Total Requests Logged" value={stats.total_requests?.toLocaleString() || '0'} />
                                    <InfoRow label="Active Tokens" value={stats.active_tokens?.toString() || '0'} />
                                    <InfoRow label="Blocked Tokens" value={stats.blocked_tokens?.toString() || '0'} />
                                </div>
                            </>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
}

function ThresholdRow({ label, description, value, window, severity }) {
    const colors = {
        high: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
        medium: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
        low: 'text-blue-400 bg-blue-500/10 border-blue-500/30'
    };
    return (
        <div className="flex items-center justify-between p-3 bg-slate-100/50 rounded-lg">
            <div>
                <p className="font-medium text-slate-900">{label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{description}</p>
            </div>
            <div className="text-right">
                <p className={`text-sm font-bold px-2 py-0.5 rounded border ${colors[severity]}`}>{value}</p>
                <p className="text-xs text-slate-500 mt-1">Window: {window}</p>
            </div>
        </div>
    );
}

function DefenseRow({ severity, action, duration, color }) {
    const colors = {
        rose: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
        amber: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
        blue: 'bg-blue-500/10 text-blue-400 border-blue-500/30'
    };
    return (
        <div className="flex items-center justify-between p-3 bg-slate-100/50 rounded-lg">
            <div className="flex items-center gap-3">
                <span className={`text-xs font-bold px-2 py-1 rounded border uppercase ${colors[color]}`}>{severity}</span>
                <span className="font-medium text-slate-900">{action}</span>
            </div>
            <span className="text-sm text-slate-500">{duration}</span>
        </div>
    );
}

function InfoRow({ label, value }) {
    return (
        <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-slate-500">{label}</span>
            <span className="text-sm font-medium text-slate-900 font-mono">{value}</span>
        </div>
    );
}

function StatusRow({ label, status, icon }) {
    const isOnline = status === 'online';
    return (
        <div className="flex items-center justify-between py-1.5">
            <div className="flex items-center gap-2 text-sm text-slate-500">
                {icon}
                {label}
            </div>
            <div className={`flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full ${isOnline
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-slate-500/10 text-slate-500 border border-slate-500/20'
                }`}>
                {isOnline && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
                {status}
            </div>
        </div>
    );
}
