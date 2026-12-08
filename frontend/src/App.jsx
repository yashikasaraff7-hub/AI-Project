import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Info, CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardPage } from './pages/DashboardPage';
import { GoogleFormIntegrationPage } from './pages/GoogleFormIntegrationPage';
import { ResponseManagementPage } from './pages/ResponseManagementPage';
import { AiAnalysisPage } from './pages/AiAnalysisPage';
import { ResponseCategorisationPage } from './pages/ResponseCategorisationPage';
import { SentimentAnalysisPage } from './pages/SentimentAnalysisPage';
import { PromptEngineeringPage } from './pages/PromptEngineeringPage';
import { ReportAnalyticsPage } from './pages/ReportAnalyticsPage';
import { TestingValidationPage } from './pages/TestingValidationPage';
import { AutomationSettingsPage } from './pages/AutomationSettingsPage';
import { api } from './api/client';

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [dataSource, setDataSource] = useState('live'); // 'all' | 'live' | 'sample'
  const didInitialSync = useRef(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState(null);
  const [counts, setCounts] = useState({ total: 0, sample: 0, live: 0 });
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [batchProcessing, setBatchProcessing] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadMeta = useCallback(async () => {
    try {
      const [intRes, respRes] = await Promise.all([
        api.getIntegrationStatus(),
        api.getResponses({ source: 'all' }),
      ]);
      setIntegrationStatus(intRes);
      if (respRes.counts) setCounts(respRes.counts);
      if (!didInitialSync.current && intRes?.sheets?.connected) {
        didInitialSync.current = true;
        await api.syncGoogleSheets();
        setRefreshTrigger((v) => v + 1);
      }
    } catch (err) {
      // Backend might still be booting on initial paint
      console.warn('Meta check:', err.message);
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta, refreshTrigger]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (integrationStatus?.sheets?.connected) {
        await api.syncGoogleSheets();
      }
      setRefreshTrigger((v) => v + 1);
      notify('success', 'Application data refreshed.');
    } catch (err) {
      notify('error', err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleQuickBatchAi = async () => {
    setBatchProcessing(true);
    try {
      const res = await api.batchProcessPending({ source: dataSource, includeFailed: true });
      if (res.attempted === 0) {
        notify('info', 'No pending valid responses waiting in queue.');
      } else {
        notify(
          res.failed > 0 ? 'warning' : 'success',
          `Gemini AI batch: ${res.succeeded} processed, ${res.failed} failed (${res.attempted} attempted).`
        );
      }
      setRefreshTrigger((v) => v + 1);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBatchProcessing(false);
    }
  };

  const triggerUpdate = () => setRefreshTrigger((v) => v + 1);

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            dataSource={dataSource}
            onNavigate={setActivePage}
            refreshTrigger={refreshTrigger}
            onNotify={notify}
            onBatchAi={handleQuickBatchAi}
            batchProcessing={batchProcessing}
          />
        );
      case 'integration':
        return <GoogleFormIntegrationPage onNotify={notify} onDataUpdated={triggerUpdate} />;
      case 'responses':
        return (
          <ResponseManagementPage
            dataSource={dataSource}
            refreshTrigger={refreshTrigger}
            onNotify={notify}
            onDataUpdated={triggerUpdate}
          />
        );
      case 'ai-analysis':
        return (
          <AiAnalysisPage
            dataSource={dataSource}
            refreshTrigger={refreshTrigger}
            onNotify={notify}
            onDataUpdated={triggerUpdate}
            onNavigate={setActivePage}
          />
        );
      case 'categorisation':
        return (
          <ResponseCategorisationPage
            dataSource={dataSource}
            refreshTrigger={refreshTrigger}
            onNotify={notify}
            onDataUpdated={triggerUpdate}
          />
        );
      case 'sentiment':
        return (
          <SentimentAnalysisPage
            dataSource={dataSource}
            refreshTrigger={refreshTrigger}
            onNotify={notify}
            onDataUpdated={triggerUpdate}
          />
        );
      case 'prompts':
        return (
          <PromptEngineeringPage
            dataSource={dataSource}
            refreshTrigger={refreshTrigger}
            onNotify={notify}
          />
        );
      case 'analytics':
        return (
          <ReportAnalyticsPage
            dataSource={dataSource}
            refreshTrigger={refreshTrigger}
            onNotify={notify}
          />
        );
      case 'testing':
        return <TestingValidationPage onNotify={notify} />;
      case 'automation':
        return (
          <AutomationSettingsPage
            refreshTrigger={refreshTrigger}
            onNotify={notify}
            onDataUpdated={triggerUpdate}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-slate-50 to-violet-50/30">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        integrationStatus={integrationStatus}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activePage={activePage}
          dataSource={dataSource}
          onChangeDataSource={setDataSource}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          onOpenMobileMenu={() => setMobileOpen(true)}
          counts={counts}
          onQuickBatchAi={handleQuickBatchAi}
          batchProcessing={batchProcessing}
        />

        {/* Clear Dataset Separation Notice */}
        {dataSource !== 'live' && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4">
            <div className="px-4 py-2.5 rounded-xl bg-violet-50/80 border border-violet-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-violet-900">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-violet-600 shrink-0" />
                <span>
                  {dataSource === 'sample'
                    ? 'Viewing clearly labelled Sample Demo Data only. Live Google Form & Google Sheets submissions are stored separately.'
                    : `Showing Combined View (${counts.live} Live Google Form/Sheets + ${counts.sample} Sample Demo records). Sample records are tagged "Sample Data".`}
                </span>
              </div>
              {!integrationStatus?.sheets?.connected && activePage !== 'integration' && (
                <button
                  onClick={() => setActivePage('integration')}
                  className="font-bold text-indigo-700 hover:underline"
                >
                  Configure Google Sheets →
                </button>
              )}
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {renderPage()}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-fadeIn">
          <div
            className={`flex items-start gap-3 px-4 py-3 rounded-2xl shadow-xl border text-xs font-medium bg-white ${
              toast.type === 'success'
                ? 'border-emerald-200 text-emerald-900'
                : toast.type === 'warning'
                  ? 'border-amber-200 text-amber-900'
                  : toast.type === 'info'
                    ? 'border-indigo-200 text-indigo-900'
                    : 'border-rose-200 text-rose-900'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
            {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />}
            {toast.type === 'error' && <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />}
            <span className="flex-1 leading-relaxed">{toast.message}</span>
            <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
