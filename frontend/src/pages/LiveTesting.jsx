import React, { useState, useCallback, useRef } from 'react';
import {
    Globe, Send, Loader2, CheckCircle2, XCircle, Clock,
    Code, ArrowRight, Zap, Shield, ChevronDown, ChevronUp,
    Copy, Activity
} from 'lucide-react';

const API_ENDPOINTS = [
    { method: 'GET', path: '/api/products', desc: 'List all products', category: 'Products' },
    { method: 'GET', path: '/api/products/1', desc: 'Get product by ID', category: 'Products' },
    { method: 'GET', path: '/api/products/2', desc: 'Get product #2', category: 'Products' },
    { method: 'GET', path: '/api/products/3', desc: 'Get product #3', category: 'Products' },
    { method: 'GET', path: '/api/users', desc: 'List all users', category: 'Users' },
    { method: 'GET', path: '/api/users/1', desc: 'Get user by ID', category: 'Users' },
    { method: 'GET', path: '/api/search?q=laptop', desc: 'Search products', category: 'Search' },
    { method: 'GET', path: '/api/search?q=mouse', desc: 'Search "mouse"', category: 'Search' },
    { method: 'GET', path: '/api/orders', desc: 'List recent orders', category: 'Orders' },
    { method: 'GET', path: '/api/orders/42', desc: 'Get order #42', category: 'Orders' },
    { method: 'POST', path: '/api/checkout', desc: 'Place an order', category: 'Orders' },
    { method: 'GET', path: '/api/stats', desc: 'Public statistics', category: 'System' },
    { method: 'GET', path: '/api/config', desc: 'App config (sensitive)', category: 'System' },
    { method: 'GET', path: '/api/health-check', desc: 'Health check', category: 'System' },
];

const METHOD_COLORS = {
    GET: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    POST: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    PUT: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    DELETE: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
};

function RequestLog({ log, index }) {
    const [expanded, setExpanded] = useState(false);
    const isSuccess = log.status >= 200 && log.status < 400;

    return (
        <div className={`border rounded-xl p-3 transition-all ${isSuccess ? 'border-slate-200/50 bg-white/30' : 'border-rose-500/30 bg-rose-500/5'
            }`}>
            <div className="flex items-center justify-between cursor-pointer" onClick={() => setExpanded(!expanded)}>
                <div className="flex items-center gap-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${METHOD_COLORS[log.method]}`}>
                        {log.method}
                    </span>
                    <span className="text-sm text-slate-700 font-mono">{log.path}</span>
                </div>
                <div className="flex items-center gap-3">
                    <span className={`text-xs font-semibold ${isSuccess ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {log.status}
                    </span>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />{log.time}ms
                    </span>
                    {expanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                </div>
            </div>
            {expanded && (
                <div className="mt-3 bg-slate-100/60 rounded-lg p-3 border border-slate-200/30">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-slate-500 font-medium">Response Body</span>
                        <button
                            onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(log.body); }}
                            className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1"
                        >
                            <Copy className="w-3 h-3" /> Copy
                        </button>
                    </div>
                    <pre className="text-xs text-slate-500 overflow-x-auto whitespace-pre-wrap max-h-48 overflow-y-auto font-mono">
                        {log.body}
                    </pre>
                </div>
            )}
        </div>
    );
}

export default function LiveTesting() {
    const [customUrl, setCustomUrl] = useState('/api/products');
    const [customMethod, setCustomMethod] = useState('GET');
    const [sending, setSending] = useState(false);
    const [burstCount, setBurstCount] = useState(1);
    const [logs, setLogs] = useState([]);
    const [token, setToken] = useState('');
    const logRef = useRef(null);

    const sendRequest = useCallback(async (method, path, headers = {}) => {
        const start = performance.now();
        try {
            const opts = { method, headers: { ...headers } };
            if (token) opts.headers['Authorization'] = `Bearer ${token}`;
            const res = await fetch(path, opts);
            const elapsed = Math.round(performance.now() - start);
            let body;
            try { body = JSON.stringify(await res.json(), null, 2); }
            catch { body = await res.text(); }
            return { method, path, status: res.status, time: elapsed, body, ts: new Date().toLocaleTimeString() };
        } catch (e) {
            const elapsed = Math.round(performance.now() - start);
            return { method, path, status: 0, time: elapsed, body: `Error: ${e.message}`, ts: new Date().toLocaleTimeString() };
        }
    }, [token]);

    const handleSend = useCallback(async (method, path) => {
        setSending(true);
        const results = [];
        for (let i = 0; i < burstCount; i++) {
            const result = await sendRequest(method, path);
            results.push(result);
            setLogs(prev => [result, ...prev].slice(0, 100));
            if (burstCount > 1 && i < burstCount - 1) {
                await new Promise(r => setTimeout(r, 50));
            }
        }
        setSending(false);
    }, [burstCount, sendRequest]);

    const handleLogin = useCallback(async () => {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'admin', password: 'admin' })
        });
        const data = await res.json();
        if (data.access_token) {
            setToken(data.access_token);
            setLogs(prev => [{
                method: 'POST', path: '/api/login', status: 200,
                time: 0, body: JSON.stringify(data, null, 2), ts: new Date().toLocaleTimeString()
            }, ...prev]);
        }
    }, []);

    const clearLogs = useCallback(() => setLogs([]), []);

    const categories = [...new Set(API_ENDPOINTS.map(e => e.category))];

    return (
        <div className="space-y-6 animate-fade-up">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-3">
                        <Globe className="w-7 h-7 text-cyan-400" />
                        Live API Testing
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                        Send real HTTP requests — every request flows through the <strong className="text-indigo-400">Watchtower</strong> + <strong className="text-rose-400">ShieldCore</strong> detection pipeline
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-white/80 border border-slate-200/50 rounded-lg px-3 py-2">
                        <span className="text-xs text-slate-500">Burst:</span>
                        <select
                            value={burstCount}
                            onChange={(e) => setBurstCount(Number(e.target.value))}
                            className="bg-transparent text-sm text-slate-700 outline-none cursor-pointer"
                        >
                            <option value={1}>1x</option>
                            <option value={5}>5x</option>
                            <option value={10}>10x</option>
                            <option value={25}>25x</option>
                            <option value={50}>50x</option>
                            <option value={100}>100x (Abuse)</option>
                        </select>
                    </div>
                    <button
                        onClick={handleLogin}
                        className={`text-xs px-3 py-2 rounded-lg border transition-all ${token
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                                : 'bg-white border-slate-600 text-slate-500 hover:border-indigo-500/50 hover:text-indigo-400'
                            }`}
                    >
                        {token ? '✓ Authenticated' : 'Login (Get JWT)'}
                    </button>
                </div>
            </div>

            {/* Info Banner */}
            <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-xl p-4 flex items-start gap-3">
                <Shield className="w-5 h-5 text-cyan-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-slate-700">
                    <strong className="text-cyan-400">Real traffic detection:</strong> Every request you send here is a real HTTP request that goes through the
                    middleware → gets logged → analyzed by <strong>Watchtower</strong> (rules) + <strong>ML Engine</strong> (Isolation Forest) → defended by <strong>ShieldCore</strong>.
                    Set <strong className="text-amber-400">Burst</strong> to 50x or 100x and rapidly click endpoints to trigger rate abuse detection.
                    Switch to <strong className="text-emerald-400">Live Traffic</strong> to see threats appear in real-time!
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left: Endpoint List */}
                <div className="space-y-4">
                    {/* Custom URL Bar */}
                    <div className="bg-white/50 border border-slate-200/50 rounded-xl p-3">
                        <div className="flex items-center gap-2">
                            <select
                                value={customMethod}
                                onChange={(e) => setCustomMethod(e.target.value)}
                                className="bg-slate-100 text-sm text-slate-700 rounded-lg px-2 py-2 border border-slate-200/50 outline-none"
                            >
                                <option>GET</option>
                                <option>POST</option>
                                <option>PUT</option>
                                <option>DELETE</option>
                            </select>
                            <input
                                type="text"
                                value={customUrl}
                                onChange={(e) => setCustomUrl(e.target.value)}
                                placeholder="/api/products"
                                className="flex-1 bg-slate-100 text-sm text-slate-900 rounded-lg px-3 py-2 border border-slate-200/50 outline-none focus:border-cyan-500/50 font-mono"
                                onKeyDown={(e) => e.key === 'Enter' && handleSend(customMethod, customUrl)}
                            />
                            <button
                                onClick={() => handleSend(customMethod, customUrl)}
                                disabled={sending}
                                className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-all disabled:opacity-50"
                            >
                                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                Send
                            </button>
                        </div>
                    </div>

                    {/* Endpoint Categories */}
                    {categories.map(cat => (
                        <div key={cat}>
                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-1">{cat}</h4>
                            <div className="space-y-1">
                                {API_ENDPOINTS.filter(e => e.category === cat).map((ep) => (
                                    <button
                                        key={`${ep.method}-${ep.path}`}
                                        onClick={() => handleSend(ep.method, ep.path)}
                                        disabled={sending}
                                        className="w-full flex items-center justify-between p-2.5 rounded-lg bg-white/30 border border-slate-200/30 hover:border-cyan-500/30 hover:bg-white/60 transition-all group disabled:opacity-50"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${METHOD_COLORS[ep.method]}`}>
                                                {ep.method}
                                            </span>
                                            <span className="text-sm text-slate-700 font-mono">{ep.path}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-slate-500">{ep.desc}</span>
                                            <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 transition-colors" />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Right: Request Log */}
                <div>
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                            <Activity className="w-4 h-4 text-cyan-400" />
                            Request Log
                            {logs.length > 0 && (
                                <span className="text-xs bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded-full">{logs.length}</span>
                            )}
                        </h3>
                        {logs.length > 0 && (
                            <button
                                onClick={clearLogs}
                                className="text-xs text-slate-500 hover:text-slate-700 transition"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                    <div ref={logRef} className="space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto pr-1">
                        {logs.length === 0 ? (
                            <div className="text-center py-16 text-slate-600">
                                <Code className="w-10 h-10 mx-auto mb-3 opacity-50" />
                                <p className="text-sm">Send a request to see responses here</p>
                                <p className="text-xs mt-1 text-slate-700">Click any endpoint or use the URL bar above</p>
                            </div>
                        ) : (
                            logs.map((log, i) => <RequestLog key={`${i}-${log.ts}`} log={log} index={i} />)
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
