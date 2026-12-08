import React, { useState, useEffect } from 'react';
import {
  Search,
  RefreshCw,
  Download,
  Eye,
  Trash2,
  Sparkles,
  AlertTriangle,
  Copy,
  Clock,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge, SentimentBadge, SourceBadge, CategoryBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';

const CATEGORIES = [
  'Student Registration',
  'Academic Feedback',
  'General Feedback',
  'Technical Issues',
  'Event Feedback',
  'Suggestions',
  'Other',
];

export function ResponseManagementPage({ dataSource, refreshTrigger, onNotify, onDataUpdated }) {
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzingId, setAnalyzingId] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [category, setCategory] = useState('all');
  const [sentiment, setSentiment] = useState('all');
  const [status, setStatus] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals
  const [selectedResponse, setSelectedResponse] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadResponses = async () => {
    setLoading(true);
    try {
      const data = await api.getResponses({
        source: dataSource,
        search,
        department,
        category,
        sentiment,
        status,
        startDate,
        endDate,
      });
      setResponses(data.responses || []);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResponses();
  }, [dataSource, department, category, sentiment, status, startDate, endDate, refreshTrigger]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadResponses();
  };

  const handleAnalyzeOne = async (id) => {
    setAnalyzingId(id);
    try {
      const res = await api.analyzeResponse(id);
      setResponses((prev) => prev.map((r) => (r.responseId === id ? res.response : r)));
      if (selectedResponse?.responseId === id) setSelectedResponse(res.response);
      onNotify?.('success', `Gemini AI analysed ${id} -> ${res.response.aiAnalysis?.category}`);
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
      loadResponses();
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteResponse(deleteTarget.responseId);
      setResponses((prev) => prev.filter((r) => r.responseId !== deleteTarget.responseId));
      onNotify?.('success', `Deleted response ${deleteTarget.responseId}.`);
      setDeleteTarget(null);
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = await api.exportCsv({
        source: dataSource,
        search,
        department,
        category,
        sentiment,
        status,
        startDate,
        endDate,
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `forminsight-responses-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify?.('success', 'Responses exported to CSV.');
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  const handleResetSample = async () => {
    try {
      await api.resetSampleData();
      onNotify?.('success', 'Sample demo dataset restored to defaults.');
      loadResponses();
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  const incompleteCount = responses.filter((r) => r.isIncomplete).length;
  const duplicateCount = responses.filter((r) => r.isDuplicate).length;
  const invalidCount = responses.filter((r) => r.isInvalid).length;
  const unprocessedCount = responses.filter((r) => r.processingStatus === 'Pending' || r.processingStatus === 'AI Failed').length;

  const departments = [...new Set(responses.map((r) => r.department).filter(Boolean))].sort();

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Automatic Detection Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          onClick={() => setStatus(status === 'Incomplete' ? 'all' : 'Incomplete')}
          className={`glass-card p-3.5 flex items-center justify-between text-left transition-all ${
            status === 'Incomplete' ? 'ring-2 ring-amber-500' : ''
          }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500">Incomplete Detected</p>
            <p className="text-xl font-extrabold text-amber-700 mt-0.5">{incompleteCount}</p>
          </div>
          <AlertTriangle className="w-5 h-5 text-amber-500" />
        </button>

        <button
          onClick={() => setStatus(status === 'Duplicate' ? 'all' : 'Duplicate')}
          className={`glass-card p-3.5 flex items-center justify-between text-left transition-all ${
            status === 'Duplicate' ? 'ring-2 ring-orange-500' : ''
          }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500">Duplicates Flagged</p>
            <p className="text-xl font-extrabold text-orange-700 mt-0.5">{duplicateCount}</p>
          </div>
          <Copy className="w-5 h-5 text-orange-500" />
        </button>

        <button
          onClick={() => setStatus(status === 'Invalid' ? 'all' : 'Invalid')}
          className={`glass-card p-3.5 flex items-center justify-between text-left transition-all ${
            status === 'Invalid' ? 'ring-2 ring-rose-500' : ''
          }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500">Invalid Data</p>
            <p className="text-xl font-extrabold text-rose-700 mt-0.5">{invalidCount}</p>
          </div>
          <ShieldAlert className="w-5 h-5 text-rose-500" />
        </button>

        <button
          onClick={() => setStatus(status === 'Pending' ? 'all' : 'Pending')}
          className={`glass-card p-3.5 flex items-center justify-between text-left transition-all ${
            status === 'Pending' ? 'ring-2 ring-indigo-500' : ''
          }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500">Unprocessed Queue</p>
            <p className="text-xl font-extrabold text-indigo-700 mt-0.5">{unprocessedCount}</p>
          </div>
          <Clock className="w-5 h-5 text-indigo-500" />
        </button>
      </div>

      {/* Search, Filters & Actions Bar */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[240px] flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by ID, student name, email, feedback, or AI summary..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field !pl-10"
              />
            </div>
            <button type="submit" className="btn-secondary !px-4">
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={loadResponses} disabled={loading} className="btn-secondary !py-2 !px-3 !text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button onClick={handleExportCsv} className="btn-secondary !py-2 !px-3 !text-xs">
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            {dataSource !== 'live' && (
              <button onClick={handleResetSample} className="btn-secondary !py-2 !px-3 !text-xs" title="Reset sample demo records">
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Sample
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select value={department} onChange={(e) => setDepartment(e.target.value)} className="input-field !py-2 !text-xs">
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field !py-2 !text-xs">
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select value={sentiment} onChange={(e) => setSentiment(e.target.value)} className="input-field !py-2 !text-xs">
            <option value="all">All Sentiments</option>
            <option value="Positive">Positive</option>
            <option value="Negative">Negative</option>
            <option value="Neutral">Neutral</option>
          </select>

          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field !py-2 !text-xs">
            <option value="all">All Statuses</option>
            <option value="Processed">Processed</option>
            <option value="Pending">Pending</option>
            <option value="Flagged">Flagged</option>
            <option value="AI Failed">AI Failed</option>
            <option value="Incomplete">Incomplete Only</option>
            <option value="Duplicate">Duplicate Only</option>
            <option value="Invalid">Invalid Only</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field !py-2 !text-xs"
            aria-label="Filter start date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field !py-2 !text-xs"
            aria-label="Filter end date"
          />
        </div>
      </div>

      {/* Responses Data Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider">
                <th className="py-3.5 px-4 font-bold">Response ID</th>
                <th className="py-3.5 px-4 font-bold">Student Name</th>
                <th className="py-3.5 px-4 font-bold">Email</th>
                <th className="py-3.5 px-4 font-bold">Department</th>
                <th className="py-3.5 px-4 font-bold">Registration Type</th>
                <th className="py-3.5 px-4 font-bold min-w-[220px]">Feedback</th>
                <th className="py-3.5 px-4 font-bold">Submission Date</th>
                <th className="py-3.5 px-4 font-bold">Processing Status</th>
                <th className="py-3.5 px-4 font-bold">AI Category</th>
                <th className="py-3.5 px-4 font-bold">Sentiment</th>
                <th className="py-3.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    Loading responses...
                  </td>
                </tr>
              ) : responses.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    No matching responses found. Try adjusting filters or submit a new response.
                  </td>
                </tr>
              ) : (
                responses.map((row) => (
                  <tr key={row.responseId} className="hover:bg-violet-50/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-slate-800">{row.responseId}</div>
                      <div className="mt-1">
                        <SourceBadge source={row.source} />
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {row.studentName || <span className="italic text-rose-500">Missing</span>}
                      <div className="text-[11px] font-normal text-slate-400">{row.studentId || 'No ID'}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{row.email || '—'}</td>
                    <td className="py-3 px-4 text-slate-700">{row.department || '—'}</td>
                    <td className="py-3 px-4 text-slate-700">{row.registrationType || '—'}</td>
                    <td className="py-3 px-4 text-slate-700 max-w-xs">
                      <p className="line-clamp-2">
                        {row.studentFeedback || <span className="italic text-amber-600">Missing feedback</span>}
                      </p>
                      {row.validationIssues?.length > 0 && (
                        <p className="text-[11px] text-rose-600 mt-1 font-medium">
                          {row.validationIssues[0]}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(row.timestamp).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={row.processingStatus} />
                    </td>
                    <td className="py-3 px-4">
                      <CategoryBadge category={row.aiAnalysis?.category} />
                    </td>
                    <td className="py-3 px-4">
                      <SentimentBadge sentiment={row.aiAnalysis?.sentiment} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedResponse(row)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50"
                          title="View Complete Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {!row.isIncomplete && !row.isInvalid && (
                          <button
                            onClick={() => handleAnalyzeOne(row.responseId)}
                            disabled={analyzingId === row.responseId}
                            className="p-1.5 rounded-lg text-violet-600 hover:bg-violet-50 disabled:opacity-50"
                            title="Run Gemini AI Analysis"
                          >
                            <Sparkles className={`w-4 h-4 ${analyzingId === row.responseId ? 'animate-spin' : ''}`} />
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteTarget(row)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Response"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Complete Response Details Modal */}
      <Modal
        open={Boolean(selectedResponse)}
        onClose={() => setSelectedResponse(null)}
        title={`Response Details — ${selectedResponse?.responseId || ''}`}
        subtitle={`Submitted on ${selectedResponse ? new Date(selectedResponse.timestamp).toLocaleString() : ''}`}
      >
        {selectedResponse && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <SourceBadge source={selectedResponse.source} />
              <StatusBadge status={selectedResponse.processingStatus} />
              <StatusBadge status={selectedResponse.validationStatus} />
              {selectedResponse.aiAnalysis?.sentiment && (
                <SentimentBadge sentiment={selectedResponse.aiAnalysis.sentiment} />
              )}
            </div>

            {selectedResponse.validationIssues?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                <p className="font-bold">Validation Flags:</p>
                <ul className="list-disc list-inside">
                  {selectedResponse.validationIssues.map((iss, idx) => (
                    <li key={idx}>{iss}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200/80">
              <div><span className="text-slate-400">Student Name:</span> <strong className="text-slate-800">{selectedResponse.studentName || '—'}</strong></div>
              <div><span className="text-slate-400">Email Address:</span> <strong className="text-slate-800">{selectedResponse.email || '—'}</strong></div>
              <div><span className="text-slate-400">Student ID:</span> <strong className="text-slate-800">{selectedResponse.studentId || '—'}</strong></div>
              <div><span className="text-slate-400">Department:</span> <strong className="text-slate-800">{selectedResponse.department || '—'}</strong></div>
              <div><span className="text-slate-400">Year of Study:</span> <strong className="text-slate-800">{selectedResponse.yearOfStudy || '—'}</strong></div>
              <div><span className="text-slate-400">Registration Type:</span> <strong className="text-slate-800">{selectedResponse.registrationType || '—'}</strong></div>
              <div><span className="text-slate-400">Experience Rating:</span> <strong className="text-slate-800">{selectedResponse.experienceRating ?? '—'} / 5</strong></div>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <p className="font-bold text-slate-700 mb-1">Student Feedback</p>
                <p className="p-3 rounded-xl bg-white border border-slate-200 text-slate-800">
                  {selectedResponse.studentFeedback || 'No feedback provided.'}
                </p>
              </div>
              <div>
                <p className="font-bold text-slate-700 mb-1">Suggestions for Improvement</p>
                <p className="p-3 rounded-xl bg-white border border-slate-200 text-slate-800">
                  {selectedResponse.suggestions || 'None provided.'}
                </p>
              </div>
            </div>

            {selectedResponse.aiAnalysis ? (
              <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50/70 to-violet-50/70 border border-violet-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-violet-900">AI Analysis Output</span>
                  <CategoryBadge category={selectedResponse.aiAnalysis.category} />
                </div>
                <p className="text-slate-800"><strong>Summary:</strong> {selectedResponse.aiAnalysis.summary}</p>
                <div>
                  <strong>Keywords:</strong>{' '}
                  {(selectedResponse.aiAnalysis.keywords || []).map((k) => (
                    <span key={k} className="inline-block mr-1.5 mb-1 px-2 py-0.5 rounded bg-white border border-violet-200 text-violet-800">
                      {k}
                    </span>
                  ))}
                </div>
                {selectedResponse.aiAnalysis.recommendations?.length > 0 && (
                  <div>
                    <strong>Recommendations:</strong>
                    <ul className="list-disc list-inside mt-1 text-slate-700">
                      {selectedResponse.aiAnalysis.recommendations.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                <span className="text-amber-800">This response has not been analysed by Gemini AI yet.</span>
                {!selectedResponse.isIncomplete && !selectedResponse.isInvalid && (
                  <button
                    onClick={() => handleAnalyzeOne(selectedResponse.responseId)}
                    disabled={analyzingId === selectedResponse.responseId}
                    className="btn-primary !py-1.5 !px-3 !text-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Analyse Now
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Response Deletion"
        subtitle="This action removes the record from application storage (and Google Sheets if synced)."
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Are you sure you want to delete response{' '}
              <strong className="font-mono">{deleteTarget.responseId}</strong> from{' '}
              <strong>{deleteTarget.studentName || 'Unknown Student'}</strong>?
            </p>
            <div className="flex justify-end gap-2.5">
              <button onClick={() => setDeleteTarget(null)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={handleConfirmDelete} disabled={deleting} className="btn-danger">
                {deleting ? 'Deleting...' : 'Delete Response'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
