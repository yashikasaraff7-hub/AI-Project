import React from 'react';
import { Menu, RefreshCw, Database, Sparkles } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';

export function TopBar({
  activePage,
  dataSource,
  onChangeDataSource,
  onRefresh,
  refreshing,
  onOpenMobileMenu,
  counts,
  onQuickBatchAi,
  batchProcessing,
}) {
  const currentNav = NAV_ITEMS.find((n) => n.id === activePage);

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              {currentNav?.label || 'FormInsight AI'}
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block">
              Intelligent Google Form Response Analysis & Reporting System
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Dataset Separation Selector */}
          <div className="flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80">
            <Database className="w-3.5 h-3.5 text-slate-500 ml-2 hidden sm:block" />
            <select
              value={dataSource}
              onChange={(e) => onChangeDataSource(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 pr-2 py-1 focus:outline-none cursor-pointer"
              title="Switch between Sample Demo Data and Live Google Forms/Sheets Submissions"
            >
              <option value="all">
                All Data ({counts?.total ?? 0})
              </option>
              <option value="live">
                Live Forms / Sheets ({counts?.live ?? 0})
              </option>
              <option value="sample">
                Sample Demo Data ({counts?.sample ?? 0})
              </option>
            </select>
          </div>

          <button
            onClick={onQuickBatchAi}
            disabled={batchProcessing}
            className="btn-primary !py-2 !px-3.5 !text-xs"
            title="Run Gemini AI analysis on pending responses"
          >
            <Sparkles className={`w-3.5 h-3.5 ${batchProcessing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {batchProcessing ? 'Analysing Pending...' : 'Analyse Pending'}
            </span>
          </button>

          <button
            onClick={onRefresh}
            disabled={refreshing}
            className="btn-secondary !py-2 !px-3 !text-xs"
            title="Refresh application data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">Refresh</span>
          </button>
        </div>
      </div>
    </header>
  );
}
