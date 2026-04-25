import React, { useState, useEffect } from 'react';
import { ShieldAlert, X, AlertTriangle, ShieldBan, Eye } from 'lucide-react';

export default function AlertToast({ alerts, onDismiss }) {
    return (
        <div className="fixed top-4 right-4 z-50 flex flex-col gap-3 max-w-md" id="alert-toast-container">
            {alerts.map((alert) => (
                <AlertToastItem key={alert.id} alert={alert} onDismiss={onDismiss} />
            ))}
        </div>
    );
}

function AlertToastItem({ alert, onDismiss }) {
    const [isVisible, setIsVisible] = useState(false);
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
        requestAnimationFrame(() => setIsVisible(true));
        const timer = setTimeout(() => {
            handleDismiss();
        }, 6000);
        return () => clearTimeout(timer);
    }, []);

    const handleDismiss = () => {
        setIsExiting(true);
        setTimeout(() => onDismiss(alert.id), 400);
    };

    const severityConfig = {
        high: {
            bg: 'bg-gradient-to-r from-rose-950/95 to-rose-900/95',
            border: 'border-rose-500/50',
            icon: <ShieldBan className="w-5 h-5 text-rose-400" />,
            badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
            glow: 'shadow-[0_0_20px_rgba(244,63,94,0.3)]'
        },
        medium: {
            bg: 'bg-gradient-to-r from-amber-950/95 to-amber-900/95',
            border: 'border-amber-500/50',
            icon: <AlertTriangle className="w-5 h-5 text-amber-400" />,
            badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
            glow: 'shadow-[0_0_20px_rgba(245,158,11,0.2)]'
        },
        low: {
            bg: 'bg-gradient-to-r from-blue-950/95 to-blue-900/95',
            border: 'border-blue-500/50',
            icon: <Eye className="w-5 h-5 text-blue-400" />,
            badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
            glow: 'shadow-[0_0_20px_rgba(59,130,246,0.2)]'
        }
    };

    const config = severityConfig[alert.severity] || severityConfig.low;

    return (
        <div
            className={`
                ${config.bg} ${config.border} ${config.glow}
                border rounded-xl p-4 backdrop-blur-xl
                transform transition-all duration-400 ease-out
                ${isVisible && !isExiting ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
            `}
        >
            <div className="flex items-start gap-3">
                <div className="mt-0.5">{config.icon}</div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${config.badge} uppercase tracking-wider`}>
                            {alert.action_taken || alert.severity}
                        </span>
                        <button onClick={handleDismiss} className="text-slate-500 hover:text-white transition-colors">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <p className="text-sm text-slate-900 font-medium leading-snug">{alert.reason}</p>
                    <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-slate-500 font-mono bg-slate-100/50 px-2 py-0.5 rounded">
                            {alert.rule || 'UNKNOWN'}
                        </span>
                        {alert.token && (
                            <span className="text-xs text-slate-500 truncate max-w-[120px]">
                                {alert.token.substring(0, 18)}...
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
