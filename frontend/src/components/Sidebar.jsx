import React from 'react';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Table2,
  Sparkles,
  Tags,
  HeartPulse,
  TerminalSquare,
  BarChart3,
  FlaskConical,
  Workflow,
  GraduationCap,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'integration', label: 'Google Form Integration', icon: FileSpreadsheet },
  { id: 'responses', label: 'Response Management', icon: Table2 },
  { id: 'ai-analysis', label: 'AI Analysis', icon: Sparkles },
  { id: 'categorisation', label: 'Response Categorisation', icon: Tags },
  { id: 'sentiment', label: 'Sentiment Analysis', icon: HeartPulse },
  { id: 'prompts', label: 'Prompt Engineering', icon: TerminalSquare },
  { id: 'analytics', label: 'Report Analytics', icon: BarChart3 },
  { id: 'testing', label: 'Testing & Validation', icon: FlaskConical },
  { id: 'automation', label: 'Automation Settings', icon: Workflow },
];

export function Sidebar({ activePage, onNavigate, integrationStatus, mobileOpen, onCloseMobile }) {
  const sheetsConnected = integrationStatus?.sheets?.connected;
  const geminiReady = integrationStatus?.gemini?.configured;

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90 w-72 select-none">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-navy-800 via-indigo-700 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-900 text-base tracking-tight">FormInsight</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-gradient-to-r from-navy-700 to-violet-600 text-white">
                AI
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
              Student Form Analytics
            </p>
          </div>
        </div>
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Platform Modules
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                if (onCloseMobile) onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                active
                  ? 'bg-gradient-to-r from-navy-800 to-violet-700 text-white shadow-md shadow-indigo-900/15'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-violet-200' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Honest Live Connection Status Footer */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/70 space-y-2.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          System Connections
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-600 font-medium">Google Sheets</span>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-semibold ${
              sheetsConnected
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${sheetsConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {sheetsConnected ? 'Connected' : 'Not Connected'}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-600 font-medium">Gemini AI API</span>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-semibold ${
              geminiReady ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${geminiReady ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {geminiReady ? 'Key Ready' : 'Missing Key'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
