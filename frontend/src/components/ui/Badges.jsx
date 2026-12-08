import React from 'react';

export function StatusBadge({ status }) {
  const styles = {
    Processed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Flagged: 'bg-rose-50 text-rose-700 border-rose-200',
    'AI Failed': 'bg-red-50 text-red-700 border-red-200',
    Valid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Incomplete: 'bg-amber-50 text-amber-700 border-amber-200',
    Duplicate: 'bg-orange-50 text-orange-700 border-orange-200',
    Invalid: 'bg-rose-50 text-rose-700 border-rose-200',
    Success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Failed: 'bg-rose-50 text-rose-700 border-rose-200',
    Passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {status || 'Unknown'}
    </span>
  );
}

export function SentimentBadge({ sentiment }) {
  if (!sentiment) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
        Unanalysed
      </span>
    );
  }
  const styles = {
    Positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Negative: 'bg-rose-50 text-rose-700 border-rose-200',
    Neutral: 'bg-slate-100 text-slate-700 border-slate-300',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[sentiment] || styles.Neutral
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          sentiment === 'Positive'
            ? 'bg-emerald-500'
            : sentiment === 'Negative'
              ? 'bg-rose-500'
              : 'bg-slate-500'
        }`}
      />
      {sentiment}
    </span>
  );
}

export function SourceBadge({ source }) {
  const map = {
    sample: { label: 'Sample Data', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
    google_sheets: { label: 'Google Sheets', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    google_form_webhook: { label: 'Google Form Live', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    manual_entry: { label: 'Manual Entry', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  };
  const cfg = map[source] || { label: source || 'Unknown', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function CategoryBadge({ category }) {
  if (!category) {
    return <span className="text-xs text-slate-400 italic">Uncategorised</span>;
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/80">
      {category}
    </span>
  );
}
