import React from 'react';
import { ShieldBan, AlertTriangle, Eye, Clock, Zap, Activity } from 'lucide-react';

export default function ThreatTimeline({ events }) {
    if (!events || events.length === 0) {
        return (
            <div className="bg-white/50 rounded-xl border border-slate-200/50 border-dashed p-8 text-center text-slate-500">
                <Activity className="w-8 h-8 mx-auto mb-3 opacity-50" />
                <p>No threat events recorded yet.</p>
                <p className="text-xs mt-1">Run the traffic simulator to generate events.</p>
            </div>
        );
    }

    const severityConfig = {
        high: {
            color: 'text-rose-400',
            bg: 'bg-rose-500/10',
            border: 'border-rose-500/30',
            line: 'bg-rose-500',
            icon: <ShieldBan className="w-4 h-4" />
        },
        medium: {
            color: 'text-amber-400',
            bg: 'bg-amber-500/10',
            border: 'border-amber-500/30',
            line: 'bg-amber-500',
            icon: <AlertTriangle className="w-4 h-4" />
        },
        low: {
            color: 'text-blue-400',
            bg: 'bg-blue-500/10',
            border: 'border-blue-500/30',
            line: 'bg-blue-500',
            icon: <Eye className="w-4 h-4" />
        }
    };

    const formatTime = (ts) => {
        if (!ts) return '';
        const d = new Date(ts);
        return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    };

    const formatDate = (ts) => {
        if (!ts) return '';
        const d = new Date(ts);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    return (
        <div className="relative">
            {/* Vertical timeline line */}
            <div className="absolute left-6 top-0 bottom-0 w-px bg-gradient-to-b from-slate-600 via-slate-700 to-transparent" />

            <div className="space-y-1">
                {events.map((event, idx) => {
                    const config = severityConfig[event.severity] || severityConfig.low;
                    return (
                        <div
                            key={event.id || idx}
                            className="relative flex items-start gap-4 pl-3 group"
                            style={{ animationDelay: `${idx * 50}ms` }}
                        >
                            {/* Timeline dot */}
                            <div className={`relative z-10 flex-shrink-0 w-7 h-7 rounded-full ${config.bg} border ${config.border} flex items-center justify-center ${config.color} group-hover:scale-110 transition-transform`}>
                                {config.icon}
                            </div>

                            {/* Event card */}
                            <div className={`flex-1 ${config.bg} border ${config.border} rounded-lg p-3 group-hover:bg-opacity-20 transition-all cursor-default`}>
                                <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                        <span className={`text-xs font-bold uppercase tracking-wider ${config.color}`}>
                                            {event.action_taken}
                                        </span>
                                        <span className="text-xs text-slate-500 font-mono bg-slate-100/50 px-1.5 py-0.5 rounded">
                                            {event.rule}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 text-xs text-slate-500">
                                        <Clock className="w-3 h-3" />
                                        <span>{formatTime(event.timestamp)}</span>
                                        <span className="text-slate-600 ml-1">{formatDate(event.timestamp)}</span>
                                    </div>
                                </div>
                                <p className="text-sm text-slate-700 leading-snug">{event.reason}</p>
                                <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                                    <span className="font-mono bg-slate-100/50 px-1.5 py-0.5 rounded truncate max-w-[200px]">
                                        {event.token}
                                    </span>
                                    {event.ip_address && (
                                        <span className="font-mono">{event.ip_address}</span>
                                    )}
                                    {event.anomaly_score && (
                                        <span className="flex items-center gap-1">
                                            <Zap className="w-3 h-3 text-amber-500" />
                                            Score: {event.anomaly_score.toFixed(3)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
