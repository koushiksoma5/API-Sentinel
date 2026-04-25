import React, { useState, useCallback } from 'react';
import {
    Zap, Play, Loader2, CheckCircle2, XCircle, Users,
    ShieldBan, Scan, Layers, BarChart3, Rocket, AlertTriangle
} from 'lucide-react';

const API_BASE = '/sim/api/simulator';

const PATTERNS = [
    {
        id: 'normal',
        name: 'Normal Traffic',
        description: '8 normal requests from random users — baseline that should NOT trigger defenses',
        icon: <Users className="w-6 h-6" />,
        color: 'emerald',
        expectedResult: 'All requests pass through normally'
    },
    {
        id: 'rate_abuse',
        name: 'Rate Abuse (Burst)',
        description: '60 burst requests from one token — triggers the >50 req/min RATE_ABUSE rule',
        icon: <Zap className="w-6 h-6" />,
        color: 'rose',
        expectedResult: 'Token gets THROTTLED after 50 requests'
    },
    {
        id: 'token_replay',
        name: 'Token Replay (Multi-IP)',
        description: 'Same stolen token used from 5 different IPs — triggers TOKEN_REPLAY rule',
        icon: <ShieldBan className="w-6 h-6" />,
        color: 'purple',
        expectedResult: 'Token gets BLOCKED after 3rd IP'
    },
    {
        id: 'endpoint_scan',
        name: 'Endpoint Scanning',
        description: 'Rapidly cycle through 12 unique API endpoints — triggers WORKFLOW_ABUSE rule',
        icon: <Scan className="w-6 h-6" />,
        color: 'amber',
        expectedResult: 'Flagged after 10th unique endpoint'
    },
    {
        id: 'combined',
        name: 'Combined Multi-Vector',
        description: 'Rate abuse + endpoint scan running simultaneously — maximum chaos',
        icon: <Layers className="w-6 h-6" />,
        color: 'red',
        expectedResult: 'Multiple tokens blocked/throttled'
    }
];

const colorMap = {
    emerald: {
        bg: 'bg-emerald-500/10',
        border: 'border-emerald-500/30',
        text: 'text-emerald-400',
        btn: 'bg-emerald-600 hover:bg-emerald-500',
        glow: 'hover:shadow-[0_0_25px_rgba(16,185,129,0.2)]'
    },
    rose: {
        bg: 'bg-rose-500/10',
        border: 'border-rose-500/30',
        text: 'text-rose-400',
        btn: 'bg-rose-600 hover:bg-rose-500',
        glow: 'hover:shadow-[0_0_25px_rgba(244,63,94,0.2)]'
    },
    purple: {
        bg: 'bg-purple-500/10',
        border: 'border-purple-500/30',
        text: 'text-purple-400',
        btn: 'bg-purple-600 hover:bg-purple-500',
        glow: 'hover:shadow-[0_0_25px_rgba(168,85,247,0.2)]'
    },
    amber: {
        bg: 'bg-amber-500/10',
        border: 'border-amber-500/30',
        text: 'text-amber-400',
        btn: 'bg-amber-600 hover:bg-amber-500',
        glow: 'hover:shadow-[0_0_25px_rgba(245,158,11,0.2)]'
    },
    red: {
        bg: 'bg-red-500/10',
        border: 'border-red-500/30',
        text: 'text-red-400',
        btn: 'bg-red-600 hover:bg-red-500',
        glow: 'hover:shadow-[0_0_25px_rgba(239,68,68,0.2)]'
    }
};

export default function Simulator() {
    const [runningPatterns, setRunningPatterns] = useState({});
    const [results, setResults] = useState({});
    const [runningAll, setRunningAll] = useState(false);

    const runPattern = useCallback(async (patternId) => {
        setRunningPatterns(prev => ({ ...prev, [patternId]: true }));
        setResults(prev => ({ ...prev, [patternId]: null }));

        try {
            const res = await fetch(`${API_BASE}/run/${patternId}`, { method: 'POST' });
            const data = await res.json();
            setResults(prev => ({ ...prev, [patternId]: { success: true, data } }));
        } catch (e) {
            setResults(prev => ({ ...prev, [patternId]: { success: false, error: e.message } }));
        }

        // Keep spinner for a bit since the simulation runs in background
        setTimeout(() => {
            setRunningPatterns(prev => ({ ...prev, [patternId]: false }));
        }, 3000);
    }, []);

    const runAll = useCallback(async () => {
        setRunningAll(true);
        try {
            await fetch(`${API_BASE}/run-all`, { method: 'POST' });
        } catch (e) {
            console.error('Error running all:', e);
        }
        setTimeout(() => setRunningAll(false), 15000);
    }, []);

    return (
        <div className="space-y-6 animate-fade-up">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-3">
                        <Rocket className="w-7 h-7 text-orange-400" />
                        Traffic Simulator
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                        Trigger attack patterns and watch real-time detection on the <strong className="text-indigo-400">Live Traffic</strong> dashboard
                    </p>
                </div>
                <button
                    onClick={runAll}
                    disabled={runningAll}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all border
                        ${runningAll
                            ? 'bg-slate-100 border-slate-600 text-slate-500 cursor-not-allowed'
                            : 'bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 border-red-500/30 text-white shadow-lg shadow-red-500/20 hover:shadow-red-500/30'
                        }`}
                >
                    {runningAll ? (
                        <><Loader2 className="w-4 h-4 animate-spin" /> Running All...</>
                    ) : (
                        <><Zap className="w-4 h-4" /> Run All Attacks</>
                    )}
                </button>
            </div>

            {/* Info Banner */}
            <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-indigo-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-slate-700">
                    <strong className="text-indigo-400">How it works:</strong> Click a pattern below to trigger simulated API traffic.
                    The backend runs the full <strong>Watchtower</strong> (rule-based) + <strong>ML Engine</strong> (Isolation Forest) + <strong>ShieldCore</strong> (defense)
                    pipeline. Events are pushed via <strong>WebSocket</strong> to the dashboard in real-time.
                    Switch to <strong className="text-emerald-400">Live Traffic</strong> to watch alert toasts and threat events appear instantly.
                </div>
            </div>

            {/* Pattern Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {PATTERNS.map((pattern) => {
                    const c = colorMap[pattern.color];
                    const isRunning = runningPatterns[pattern.id];
                    const result = results[pattern.id];

                    return (
                        <div
                            key={pattern.id}
                            className={`${c.bg} border ${c.border} rounded-xl p-5 transition-all duration-300 ${c.glow} group`}
                        >
                            {/* Icon + Title */}
                            <div className="flex items-center gap-3 mb-3">
                                <div className={`p-2.5 rounded-xl bg-slate-100/60 ${c.text}`}>
                                    {pattern.icon}
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-100">{pattern.name}</h3>
                                </div>
                            </div>

                            {/* Description */}
                            <p className="text-sm text-slate-500 leading-relaxed mb-3">
                                {pattern.description}
                            </p>

                            {/* Expected Result */}
                            <div className="text-xs text-slate-500 bg-slate-100/40 rounded-lg px-3 py-2 mb-4">
                                <span className="font-medium text-slate-500">Expected: </span>
                                {pattern.expectedResult}
                            </div>

                            {/* Run Button */}
                            <button
                                onClick={() => runPattern(pattern.id)}
                                disabled={isRunning}
                                className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all text-white ${isRunning ? 'bg-slate-100 cursor-not-allowed opacity-60' : c.btn
                                    }`}
                            >
                                {isRunning ? (
                                    <><Loader2 className="w-4 h-4 animate-spin" /> Simulating...</>
                                ) : (
                                    <><Play className="w-4 h-4" /> Launch Attack</>
                                )}
                            </button>

                            {/* Result feedback */}
                            {result && (
                                <div className={`mt-3 text-xs p-2 rounded-lg flex items-center gap-2 ${result.success
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                    }`}>
                                    {result.success ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                                    {result.success ? result.data.message : `Error: ${result.error}`}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
