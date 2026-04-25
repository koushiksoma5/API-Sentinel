import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    Globe2, Send, Loader2, CheckCircle2, Clock,
    Shield, ShieldAlert, ChevronDown, ChevronUp,
    Copy, ExternalLink, Zap, BarChart3, AlertTriangle,
    Key, Lock, Cookie, Tag, Server, Hash, Activity,
    Play, Square, Radio, Eye, TrendingUp, XCircle
} from 'lucide-react';

/* ── colour palettes ─────────────────────────────── */
const SITE_ICONS = { github: '🐙', google: '🔍', jsonplaceholder: '📝', httpbin: '🔄', restcountries: '🌍', coinapi: '💰' };
const SITE_COLORS = {
    github: { bg: 'bg-slate-500/10', border: 'border-slate-500/30', text: 'text-slate-700' },
    google: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', text: 'text-blue-400' },
    jsonplaceholder: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400' },
    httpbin: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400' },
    restcountries: { bg: 'bg-violet-500/10', border: 'border-violet-500/30', text: 'text-violet-400' },
    coinapi: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', text: 'text-yellow-400' },
};
const TOKEN_ICONS = {
    rate_limit: <BarChart3 className="w-3.5 h-3.5 text-amber-400" />,
    auth_token: <Key className="w-3.5 h-3.5 text-rose-400" />,
    session_token: <Cookie className="w-3.5 h-3.5 text-orange-400" />,
    cache_token: <Tag className="w-3.5 h-3.5 text-cyan-400" />,
    request_id: <Hash className="w-3.5 h-3.5 text-indigo-400" />,
    server_info: <Server className="w-3.5 h-3.5 text-slate-500" />,
    api_key: <Lock className="w-3.5 h-3.5 text-red-400" />,
    metadata: <Tag className="w-3.5 h-3.5 text-slate-500" />,
};
const TOKEN_COLORS = {
    rate_limit: 'bg-amber-500/10 border-amber-500/20 text-amber-300',
    auth_token: 'bg-rose-500/10 border-rose-500/20 text-rose-300',
    session_token: 'bg-orange-500/10 border-orange-500/20 text-orange-300',
    cache_token: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300',
    request_id: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300',
    server_info: 'bg-slate-500/10 border-slate-500/20 text-slate-500',
    api_key: 'bg-red-500/10 border-red-500/20 text-red-300',
    metadata: 'bg-slate-500/10 border-slate-500/20 text-slate-500',
};

/* ── small components ─────────────────────────────── */

function DetectionBadge({ detection }) {
    if (!detection || !detection.flagged)
        return <span className="flex items-center gap-1 text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20"><CheckCircle2 className="w-3 h-3" /> ALLOWED</span>;
    const c = detection.action === 'BLOCKED' ? 'bg-red-500/10 text-red-400 border-red-500/20'
        : detection.action === 'THROTTLED' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
            : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
    return <span className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border ${c}`}><ShieldAlert className="w-3 h-3" /> {detection.action}</span>;
}

function RealTokens({ tokens }) {
    if (!tokens || Object.keys(tokens).length === 0) return null;
    return (
        <div className="space-y-1.5">
            <h5 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Key className="w-3 h-3" /> Real Tokens & API Data Detected</h5>
            <div className="grid grid-cols-1 gap-1">
                {Object.entries(tokens).map(([key, info]) => (
                    <div key={key} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border ${TOKEN_COLORS[info.type] || TOKEN_COLORS.metadata}`}>
                        {TOKEN_ICONS[info.type] || TOKEN_ICONS.metadata}
                        <span className="text-[10px] font-medium min-w-[100px]">{info.label}</span>
                        <span className="text-[10px] font-mono opacity-80 truncate flex-1">{info.value}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function RiskBar({ score }) {
    const color = score >= 70 ? 'bg-red-500' : score >= 40 ? 'bg-amber-500' : 'bg-emerald-500';
    return (
        <div className="flex items-center gap-2 w-full">
            <div className="flex-1 h-1.5 bg-slate-100/50 rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${score}%` }} />
            </div>
            <span className={`text-[10px] font-bold ${score >= 70 ? 'text-red-400' : score >= 40 ? 'text-amber-400' : 'text-emerald-400'}`}>{score}</span>
        </div>
    );
}

function TrafficRow({ result }) {
    const [expanded, setExpanded] = useState(false);
    const tokenCount = result.real_tokens ? Object.keys(result.real_tokens).length : 0;
    const rateTokens = result.real_tokens ? Object.values(result.real_tokens).filter(t => t.type === 'rate_limit') : [];

    return (
        <div className="border-b border-slate-300/80 hover:bg-white/40 transition-colors">
            <div className="flex items-center gap-3 p-2 cursor-pointer group" onClick={() => setExpanded(!expanded)}>
                {/* Timestamp */}
                <div className="w-16 flex-shrink-0 text-[10px] text-slate-500 whitespace-nowrap">{result.ts}</div>

                {/* Status */}
                <div className="w-12 flex-shrink-0 flex justify-center">
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${result.status_code >= 200 && result.status_code < 400 ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>
                        {result.status_code}
                    </span>
                </div>

                {/* URL */}
                <div className="flex-1 min-w-0 flex flex-col">
                    <span className="text-[11px] text-slate-700 font-mono truncate group-hover:text-violet-300 transition-colors">
                        {result.url ? result.url.replace('https://', '') : result.domain}
                    </span>
                    {rateTokens.length > 0 && (
                        <span className="text-[9px] text-cyan-400 font-mono mt-0.5">{rateTokens.find(t => t.label.includes('Remaining'))?.value || ''} limits left</span>
                    )}
                </div>

                {/* Detection */}
                <div className="w-24 flex-shrink-0 flex items-center">
                    <DetectionBadge detection={result.detection} />
                </div>

                {/* Tokens */}
                <div className="w-20 flex-shrink-0 flex items-center">
                    {tokenCount > 0 ? (
                        <div className="flex items-center gap-1 bg-white/60 px-1.5 py-0.5 rounded border border-slate-200/50">
                            <Key className="w-2.5 h-2.5 text-amber-400" />
                            <span className="text-[9px] text-slate-500 font-mono">{tokenCount} found</span>
                        </div>
                    ) : <span className="text-[9px] text-slate-600">-</span>}
                </div>

                {/* Latency */}
                <div className="w-16 flex-shrink-0 flex items-center justify-end gap-1">
                    <span className="text-right text-[10px] text-slate-500 font-mono">{result.response_time_ms}ms</span>
                    <ChevronDown className={`w-3 h-3 text-slate-600 transition-transform ${expanded ? 'rotate-180 text-violet-400' : ''}`} />
                </div>
            </div>

            {/* Expanded Details Panel */}
            {expanded && (
                <div className="bg-slate-100/60 p-3 lg:p-4 border-t border-slate-300/80 shadow-inner">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Left Side: Pipeline Details */}
                        <div className="space-y-4">
                            <RealTokens tokens={result.real_tokens} />

                            {result.pipeline && (
                                <div className="space-y-2">
                                    <h5 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Shield className="w-3 h-3" /> Security Pipeline Analysis</h5>
                                    <div className="bg-white/50 rounded-lg p-2.5 border border-slate-200/50 space-y-2">
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="text-slate-500 flex items-center gap-1.5"><Shield className="w-3 h-3 text-indigo-400" />Watchtower Rule</span>
                                            <span className={`font-mono ${result.pipeline.watchtower.flagged ? 'text-amber-400' : 'text-emerald-400'}`}>
                                                {result.pipeline.watchtower.flagged ? result.pipeline.watchtower.rule : 'CLEAN'}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="text-slate-500 flex items-center gap-1.5"><BarChart3 className="w-3 h-3 text-rose-400" />ML Threat Score</span>
                                            <span className={`font-mono ${result.pipeline.ml_engine.flagged ? 'text-rose-400' : 'text-emerald-400'}`}>
                                                {result.pipeline.ml_engine.score ? result.pipeline.ml_engine.score.toFixed(3) : 'N/A'}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="text-slate-500 flex items-center gap-1.5"><Activity className="w-3 h-3 text-cyan-400" />Frequency Profile</span>
                                            <span className="text-cyan-400 font-mono">{result.pipeline.request_frequency}</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Right Side: Raw Payload Response */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Server className="w-3 h-3" /> Raw Response</span>
                                <button onClick={e => { e.stopPropagation(); navigator.clipboard.writeText(JSON.stringify(result.body, null, 2)); }} className="text-[10px] text-slate-500 hover:text-white flex items-center gap-1 transition-colors">
                                    <Copy className="w-3 h-3" /> Copy JSON
                                </button>
                            </div>
                            <pre className="bg-[#f8fafc] rounded-lg p-3 text-[11px] text-emerald-300/80 overflow-x-auto whitespace-pre-wrap max-h-48 overflow-y-auto font-mono border border-slate-200/50 shadow-inner">
                                {typeof result.body === 'string' ? result.body : JSON.stringify(result.body, null, 2)}
                            </pre>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

/* ── MAIN PAGE ─────────────────────────────────── */

export default function ExternalTesting() {
    const [targets, setTargets] = useState({});
    const [results, setResults] = useState([]);
    const [sending, setSending] = useState(null);
    const [customUrl, setCustomUrl] = useState('https://api.github.com');
    const [stats, setStats] = useState({ fetched: 0, flagged: 0, tokens: 0, blocked: 0 });
    const [tokenIntel, setTokenIntel] = useState([]);
    const [scanCount, setScanCount] = useState(0);
    const [activeTab, setActiveTab] = useState('monitor'); // monitor | intelligence

    useEffect(() => {
        fetch('/proxy/targets').then(r => r.json()).then(d => setTargets(d.targets || {})).catch(() => { });
        loadTokenIntel();
    }, []);

    const loadTokenIntel = useCallback(() => {
        fetch('/proxy/token-intelligence').then(r => r.json()).then(d => setTokenIntel(d.tokens || [])).catch(() => { });
    }, []);

    // High-Throughput Sub-Millisecond WebSocket Stream
    useEffect(() => {
        let ws;
        let reconnectTimer;

        const connectWs = () => {
            let wsUrl;
            if (import.meta.env.VITE_API_URL) {
                let baseUrl = import.meta.env.VITE_API_URL.replace(/^http/, 'ws');
                if (baseUrl.endsWith('/')) baseUrl = baseUrl.slice(0, -1);
                wsUrl = `${baseUrl}/proxy/ws/scan-results`;
            } else {
                const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
                wsUrl = `${protocol}//${window.location.host}/proxy/ws/scan-results`;
            }
            ws = new WebSocket(wsUrl);

            ws.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);

                    // Consume firehose of individual scan results instantly
                    if (msg.type === 'live_scan') {
                        const r = msg.data;
                        const newResult = {
                            url: r.external_response?.url,
                            ...r.external_response,
                            detection: r.detection,
                            pipeline: r.pipeline,
                            ts: r.ts || new Date().toLocaleTimeString(),
                        };

                        // Functional state update capped at 100 to ensure 60FPS React rendering
                        setResults(prev => [newResult, ...prev].slice(0, 100));

                        // Optimistically tick stats upwards smoothly
                        setStats(prev => ({
                            fetched: prev.fetched + 1,
                            flagged: prev.flagged + (r.detection?.flagged ? 1 : 0),
                            tokens: prev.tokens + (r.external_response?.real_tokens ? Object.keys(r.external_response.real_tokens).length : 0),
                            blocked: prev.blocked + (r.detection?.action === 'BLOCKED' ? 1 : 0)
                        }));
                    }
                } catch (e) { }
            };

            ws.onclose = () => {
                reconnectTimer = setTimeout(connectWs, 3000);
            };
        };

        connectWs();

        // Initial fetch for Token Intel tab
        if (activeTab === 'intelligence') loadTokenIntel();

        return () => {
            if (ws) ws.close();
            clearTimeout(reconnectTimer);
        };
    }, [activeTab, loadTokenIntel]);

    const fetchUrl = useCallback(async (url) => {
        setSending(url);
        try {
            await fetch('/proxy/fetch', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url }),
            });
            // Result will be picked up by the autonomous sync loop
        } catch (e) { }
        setSending(null);
    }, []);

    return (
        <div className="space-y-4 animate-fade-up">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-3">
                        <Shield className="w-7 h-7 text-violet-400" />
                        API Token Abuse Detection
                    </h2>
                    <p className="text-slate-500 text-sm mt-0.5">Fully autonomous SOC monitoring engine — real-time token tracking & blocking</p>
                </div>
                {/* Autonomous SOC Badge */}
                <div className="flex items-center gap-3 px-4 py-2 border border-violet-500/30 bg-violet-500/10 rounded-xl">
                    <div className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-violet-500"></span>
                    </div>
                    <div>
                        <p className="text-sm font-bold text-violet-300">Autonomous SOC Engine Active</p>
                        <p className="text-[10px] text-violet-400/80 uppercase tracking-wider">Scanning 4 random APIs every 5s</p>
                    </div>
                </div>
            </div>

            {/* Live Stats Bar */}
            <div className="grid grid-cols-5 gap-3">
                <div className="bg-white/50 border border-slate-200/40 rounded-xl p-3 text-center">
                    <p className="text-xl font-bold text-cyan-400">{stats.fetched}</p>
                    <p className="text-[9px] text-slate-500 uppercase tracking-wider mt-0.5">Total Requests</p>
                </div>
                <div className="bg-white/50 border border-slate-200/40 rounded-xl p-3 text-center">
                    <p className="text-xl font-bold text-amber-400">{stats.tokens}</p>
                    <p className="text-[9px] text-slate-500 uppercase tracking-wider mt-0.5">Tokens Found</p>
                </div>
                <div className="bg-white/50 border border-slate-200/40 rounded-xl p-3 text-center">
                    <p className="text-xl font-bold text-orange-400">{stats.flagged}</p>
                    <p className="text-[9px] text-slate-500 uppercase tracking-wider mt-0.5">Threats Detected</p>
                </div>
                <div className="bg-white/50 border border-slate-200/40 rounded-xl p-3 text-center">
                    <p className="text-xl font-bold text-red-400">{stats.blocked}</p>
                    <p className="text-[9px] text-slate-500 uppercase tracking-wider mt-0.5">Tokens Blocked</p>
                </div>
                <div className="bg-white/50 border border-slate-200/40 rounded-xl p-3 text-center">
                    <p className="text-xl font-bold text-violet-400">{scanCount}</p>
                    <p className="text-[9px] text-slate-500 uppercase tracking-wider mt-0.5">Scan Cycles</p>
                </div>
            </div>



            {/* Tab Bar */}
            <div className="flex items-center gap-1 bg-white/50 rounded-xl p-1 border border-slate-200/40 w-fit">
                <button onClick={() => setActiveTab('monitor')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === 'monitor' ? 'bg-violet-600 text-white shadow' : 'text-slate-500 hover:text-slate-900'}`}>
                    <Radio className="w-3.5 h-3.5" /> Live Monitor
                </button>
                <button onClick={() => { setActiveTab('intelligence'); loadTokenIntel(); }} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === 'intelligence' ? 'bg-violet-600 text-white shadow' : 'text-slate-500 hover:text-slate-900'}`}>
                    <Eye className="w-3.5 h-3.5" /> Token Intelligence
                </button>
            </div>

            {activeTab === 'monitor' ? (
                <>
                    {/* Custom URL */}
                    <div className="bg-white/50 border border-slate-200/50 rounded-xl p-3">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/15 px-2 py-1 rounded border border-emerald-500/30">GET</span>
                            <input type="text" value={customUrl} onChange={e => setCustomUrl(e.target.value)}
                                placeholder="https://api.github.com/users/octocat"
                                className="flex-1 bg-slate-100 text-sm text-slate-900 rounded-lg px-3 py-2 border border-slate-200/50 outline-none focus:border-violet-500/50 font-mono"
                                onKeyDown={e => e.key === 'Enter' && fetchUrl(customUrl)} />
                            <button onClick={() => fetchUrl(customUrl)} disabled={!!sending}
                                className="bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-all disabled:opacity-50">
                                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Fetch
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                        {/* Left: Targets (narrower) */}
                        <div className="lg:col-span-2 space-y-2 max-h-[calc(100vh-420px)] overflow-y-auto pr-1">
                            <h3 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-1 sticky top-0 bg-slate-100/80 backdrop-blur py-1 z-10">Live API Targets</h3>
                            {Object.entries(targets).map(([key, site]) => {
                                const colors = SITE_COLORS[key] || SITE_COLORS.github;
                                return (
                                    <div key={key} className={`${colors.bg} border ${colors.border} rounded-xl overflow-hidden`}>
                                        <div className="flex items-center justify-between p-2 border-b border-slate-200/20">
                                            <h4 className={`font-semibold text-xs ${colors.text} flex items-center gap-1.5`}>
                                                <span>{SITE_ICONS[key]}</span>{site.name}
                                            </h4>
                                            <button onClick={() => { const urls = site.urls.map(u => u.url); urls.forEach((u, i) => setTimeout(() => fetchUrl(u), i * 500)); }}
                                                disabled={!!sending} className="text-[9px] font-semibold bg-white/60 hover:bg-slate-100/60 text-slate-500 hover:text-amber-400 px-1.5 py-0.5 rounded border border-slate-200/50 transition-all disabled:opacity-50 flex items-center gap-1">
                                                <Zap className="w-2.5 h-2.5" /> Scan All
                                            </button>
                                        </div>
                                        <div className="p-0.5">
                                            {site.urls.map(u => (
                                                <button key={u.url} onClick={() => fetchUrl(u.url)} disabled={!!sending}
                                                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-white/40 transition-all group disabled:opacity-50 text-left">
                                                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                                        <ExternalLink className="w-2.5 h-2.5 text-slate-600 group-hover:text-violet-400 flex-shrink-0" />
                                                        <span className="text-[10px] text-slate-700 font-mono truncate">{u.url.replace('https://', '')}</span>
                                                    </div>
                                                    <span className="text-[9px] text-slate-600 ml-1 flex-shrink-0">{u.desc}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Right: Live Feed (wider) */}
                        <div className="lg:col-span-3">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                                    <Activity className="w-3.5 h-3.5 text-violet-400" /> Live Detection Feed
                                    {results.length > 0 && <span className="text-[10px] bg-violet-500/10 text-violet-400 px-2 py-0.5 rounded-full normal-case">{results.length}</span>}
                                </h3>
                                {results.length > 0 && <button onClick={() => { setResults([]); setStats({ fetched: 0, flagged: 0, tokens: 0, blocked: 0 }); setScanCount(0); }} className="text-[10px] text-slate-500 hover:text-slate-700">Clear</button>}
                            </div>
                            <div className="flex bg-white/80 rounded-t-lg p-2 text-[10px] uppercase tracking-wider font-semibold text-slate-500 border border-slate-200/50 mb-1">
                                <div className="w-16 flex-shrink-0">Time</div>
                                <div className="w-12 flex-shrink-0 text-center">Status</div>
                                <div className="flex-1 min-w-0">Target / Endpoint</div>
                                <div className="w-24 flex-shrink-0">Watchtower</div>
                                <div className="w-20 flex-shrink-0">Tokens</div>
                                <div className="w-16 flex-shrink-0 text-right pr-4">Latency</div>
                            </div>
                            <div className="bg-slate-100 border border-slate-200/50 rounded-b-lg max-h-[calc(100vh-420px)] overflow-y-auto overflow-x-hidden">
                                {results.length === 0 ? (
                                    <div className="text-center py-16 text-slate-600">
                                        <Shield className="w-10 h-10 mx-auto mb-3 opacity-40" />
                                        <p className="text-sm font-medium">No traffic yet</p>
                                        <p className="text-xs mt-1 text-slate-700">Listening to WebSocket firehose...</p>
                                    </div>
                                ) : results.map((r, i) => <TrafficRow key={`${i}-${r.ts}`} result={r} />)}
                            </div>
                        </div>
                    </div>
                </>
            ) : (
                /* ── Token Intelligence Tab ─────────────── */
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-500">Per-token risk analysis across all monitored APIs</p>
                        <button onClick={loadTokenIntel} className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1"><Activity className="w-3 h-3" /> Refresh</button>
                    </div>

                    {tokenIntel.length === 0 ? (
                        <div className="text-center py-16 text-slate-600">
                            <Eye className="w-10 h-10 mx-auto mb-3 opacity-40" />
                            <p className="text-sm font-medium">No token data yet</p>
                            <p className="text-xs mt-1 text-slate-700">Start monitoring to collect token intelligence</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {/* Header Row */}
                            <div className="grid grid-cols-12 gap-2 text-[10px] text-slate-500 uppercase tracking-wider px-3 py-1">
                                <div className="col-span-3">Token</div>
                                <div className="col-span-1 text-center">Requests</div>
                                <div className="col-span-1 text-center">Threats</div>
                                <div className="col-span-1 text-center">Endpoints</div>
                                <div className="col-span-1 text-center">Status</div>
                                <div className="col-span-2">Risk Score</div>
                                <div className="col-span-1 text-center">Rule</div>
                                <div className="col-span-2 text-center">Severity</div>
                            </div>
                            {tokenIntel.map((t, i) => (
                                <div key={t.token} className={`grid grid-cols-12 gap-2 items-center px-3 py-2.5 rounded-xl border transition-all hover:border-slate-600/50 ${t.risk_score >= 70 ? 'bg-red-500/5 border-red-500/20' :
                                    t.risk_score >= 40 ? 'bg-amber-500/5 border-amber-500/20' :
                                        'bg-white/30 border-slate-200/30'
                                    }`}>
                                    <div className="col-span-3 flex items-center gap-2 min-w-0">
                                        <Key className={`w-3.5 h-3.5 flex-shrink-0 ${t.risk_score >= 70 ? 'text-red-400' : t.risk_score >= 40 ? 'text-amber-400' : 'text-slate-500'}`} />
                                        <span className="text-xs font-mono text-slate-700 truncate">{t.token}</span>
                                    </div>
                                    <div className="col-span-1 text-center text-xs text-cyan-400 font-bold">{t.requests}</div>
                                    <div className="col-span-1 text-center text-xs text-amber-400 font-bold">{t.threats}</div>
                                    <div className="col-span-1 text-center text-xs text-slate-500">{t.endpoints}</div>
                                    <div className="col-span-1 text-center">
                                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${t.status === 'BLOCKED' ? 'bg-red-500/15 text-red-400' :
                                            t.status === 'THROTTLED' ? 'bg-amber-500/15 text-amber-400' :
                                                'bg-emerald-500/15 text-emerald-400'
                                            }`}>{t.status}</span>
                                    </div>
                                    <div className="col-span-2"><RiskBar score={t.risk_score} /></div>
                                    <div className="col-span-1 text-center text-[10px] text-slate-500 font-mono">{t.last_rule || '—'}</div>
                                    <div className="col-span-2 text-center">
                                        {t.last_severity ? (
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${t.last_severity === 'high' ? 'bg-red-500/15 text-red-400' :
                                                t.last_severity === 'medium' ? 'bg-amber-500/15 text-amber-400' :
                                                    'bg-blue-500/15 text-blue-400'
                                                }`}>{t.last_severity.toUpperCase()}</span>
                                        ) : <span className="text-[10px] text-slate-600">—</span>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
