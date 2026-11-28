import React from 'react';
import {
  Search,
  Eye,
  Lock,
  ShieldAlert,
  History,
  Inbox,
} from 'lucide-react';

const PRIORITY_STYLES = {
  Low: 'bg-slate-100 text-slate-700 border-slate-200',
  Medium: 'bg-sky-50 text-sky-700 border-sky-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
};

const OUTCOME_STYLES = {
  Answered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Ticket raised': 'bg-amber-50 text-amber-800 border-amber-200',
  Refused: 'bg-rose-50 text-rose-700 border-rose-200',
};

function formatTime(ts) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return ts;
  }
}

export default function ConversationsTable({
  conversations,
  loading,
  filters,
  onFilterChange,
  config,
  onSelectConversation,
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Conversation History
          </h2>
          <p className="text-xs text-slate-500">
            Click any conversation to inspect redacted inputs, reasoning, citations, and submit overrides.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onFilterChange({ ...filters, search: e.target.value })}
              placeholder="Search user, dept, message, ticket..."
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 w-60"
            />
          </div>

          <select
            value={filters.category}
            onChange={(e) => onFilterChange({ ...filters, category: e.target.value })}
            className="text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="All">All Categories</option>
            {(config?.categories || []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={filters.priority}
            onChange={(e) => onFilterChange({ ...filters, priority: e.target.value })}
            className="text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="All">All Priorities</option>
            {(config?.priorities || []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={filters.outcome}
            onChange={(e) => onFilterChange({ ...filters, outcome: e.target.value })}
            className="text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="All">All Outcomes</option>
            {(config?.outcomes || []).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">
          Loading conversations...
        </div>
      ) : conversations.length === 0 ? (
        <div className="p-12 text-center">
          <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Inbox className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-700">
            No conversations found
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Send a message from the Employee Chat tab or adjust your filters.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-4">KB / Ticket</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {conversations.map((conv) => (
                <tr
                  key={conv.id}
                  onClick={() => onSelectConversation(conv)}
                  className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">
                      {conv.employee_name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {conv.employee_id} &middot; {conv.id}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{conv.department}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                      {conv.category}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        PRIORITY_STYLES[conv.priority] || PRIORITY_STYLES.Medium
                      }`}
                    >
                      {conv.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        OUTCOME_STYLES[conv.outcome] || OUTCOME_STYLES.Answered
                      }`}
                    >
                      {conv.outcome}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {conv.kb_article_id && (
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {conv.kb_article_id}
                        </span>
                      )}
                      {conv.ticket_id && (
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          {conv.ticket_id}
                        </span>
                      )}
                      {conv.masked_entities?.length > 0 && (
                        <span
                          title="Secrets masked"
                          className="inline-flex items-center text-emerald-700 bg-emerald-50 border border-emerald-200 rounded p-0.5"
                        >
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                      {conv.security_flags?.includes('PROMPT_INJECTION_BLOCKED') && (
                        <span
                          title="Prompt injection blocked"
                          className="inline-flex items-center text-rose-700 bg-rose-50 border border-rose-200 rounded p-0.5"
                        >
                          <ShieldAlert className="w-3 h-3" />
                        </span>
                      )}
                      {conv.overrides?.length > 0 && (
                        <span
                          title="Admin overridden"
                          className="inline-flex items-center text-violet-700 bg-violet-50 border border-violet-200 rounded p-0.5"
                        >
                          <History className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {formatTime(conv.timestamp)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectConversation(conv);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 px-2.5 py-1 rounded-md hover:bg-indigo-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
