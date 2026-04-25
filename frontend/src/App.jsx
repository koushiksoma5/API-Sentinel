import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Activity, ShieldAlert, History, Settings2, Zap, Globe2, BarChart3 } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import TokenHistory from './pages/TokenHistory';
import Settings from './pages/Settings';
import ExternalTesting from './pages/ExternalTesting';

function NavLink({ to, icon, label }) {
    const location = useLocation();
    const isActive = location.pathname === to;
    return (
        <Link
            to={to}
            className={`flex items-center gap-3 px-6 py-3 text-sm font-medium transition-all duration-200 border-l-3 ${isActive
                ? 'text-indigo-600 bg-indigo-500/10 border-l-[3px] border-indigo-500 font-semibold'
                : 'text-slate-500 hover:bg-white/50 hover:text-slate-900 border-l-[3px] border-transparent'
                }`}
        >
            {icon}
            {label}
        </Link>
    );
}

function AppContent() {
    return (
        <div className="flex h-screen bg-slate-50 text-slate-900">

            {/* Sidebar */}
            <aside className="w-64 sidebar-gradient border-r border-slate-200/50 flex flex-col">
                <div className="p-6">
                    <div className="flex items-center gap-3">
                        <div className="sidebar-accent p-2 rounded-xl">
                            <ShieldAlert className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-white tracking-tight">Watchtower</h1>
                            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-medium">API Abuse Prevention</p>
                        </div>
                    </div>
                </div>

                <nav className="flex-1 mt-2 space-y-0.5">
                    <NavLink to="/" icon={<Activity className="w-5 h-5 text-emerald-400" />} label="Data Traffic Grid" />
                    <NavLink to="/dashboard" icon={<BarChart3 className="w-5 h-5 text-violet-400" />} label="Global Analytics" />
                    <NavLink to="/history" icon={<History className="w-5 h-5 text-blue-400" />} label="Token History" />
                    <NavLink to="/settings" icon={<Settings2 className="w-5 h-5 text-purple-400" />} label="Settings" />
                </nav>

                {/* Sidebar footer */}
                <div className="p-4 border-t border-slate-200/50">
                    <div className="bg-white/80 rounded-lg p-3 border border-slate-200/50">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <Zap className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Dual Engine Active</span>
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                            <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full font-medium">Watchtower</span>
                            <span className="text-[10px] bg-rose-500/10 text-rose-400 px-2 py-0.5 rounded-full font-medium">ShieldCore</span>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto">
                <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/50 p-4 sticky top-0 z-10 flex justify-between items-center">
                    <h2 className="text-lg font-semibold text-slate-900">Security Operations Center</h2>
                    <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-400/10 px-3 py-1.5 rounded-full border border-emerald-400/20">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                        </span>
                        Real-Time Monitoring
                    </div>
                </header>

                <div className="p-6">
                    <Routes>
                        <Route path="/" element={<ExternalTesting />} />
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/history" element={<TokenHistory />} />
                        <Route path="/settings" element={<Settings />} />
                    </Routes>
                </div>
            </main>
        </div>
    );
}

function App() {
    return (
        <Router>
            <AppContent />
        </Router>
    );
}

export default App;
