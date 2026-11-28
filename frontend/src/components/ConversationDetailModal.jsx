import React, { useState } from 'react';
import {
  X,
  Lock,
  BookOpen,
  Ticket,
  ShieldCheck,
  History,
  AlertCircle,
} from 'lucide-react';
import { submitOverride } from '../api/client';

export default function ConversationDetailModal({
  conversation,
  config,
  onClose,
  onUpdated,
}) {
  const [category, setCategory] = useState(conversation.category);
  const [priority, setPriority] = useState(conversation.priority);
  const [outcome, setOutcome] = useState(conversation.outcome);
  const [adminName, setAdminName] = useState('IT Helpdesk Lead');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleOverride = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!reason.trim() || reason.trim().length < 3) {
      setError('Please provide an audit reason (at least 3 characters).');
      return;
    }
    setSaving(true);
    try {
      const updated = await submitOverride(conversation.id, {
        admin_name: adminName,
        category,
        priority,
        outcome,
        reason,
      });
      setReason('');
      setSuccessMsg('Override saved to audit trail.');
      onUpdated(updated);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save override.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                {conversation.id} &middot; {conversation.employee_name}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-medium">
                {conversation.department}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Trusted ID: <span className="font-mono">{conversation.employee_id}</span> &middot; Mode:{' '}
              {conversation.ai_provider} &middot; Confidence:{' '}
              {Math.round((conversation.confidence || 0) * 100)}%
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {/* Security Flags */}
          {(conversation.masked_entities?.length > 0 ||
            conversation.security_flags?.length > 0) && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-xs font-semibold text-slate-700">
                Security Controls Applied:
              </span>
              {conversation.masked_entities?.map((m) => (
                <span
                  key={m}
                  className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium"
                >
                  <Lock className="w-3 h-3" /> Masked {m}
                </span>
              ))}
              {conversation.security_flags?.map((flag) => (
                <span
                  key={flag}
                  className="text-xs px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono"
                >
                  {flag}
                </span>
              ))}
            </div>
          )}

          {/* Original Redacted Message */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Original Message (Redacted Before Persistence)
            </h4>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 whitespace-pre-wrap">
              {conversation.original_message}
            </div>
          </div>

          {/* Classification & Citation & Ticket */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="border border-slate-200 rounded-lg p-3">
              <p className="text-xs text-slate-500">Classification</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {conversation.category}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Priority: <span className="font-medium">{conversation.priority}</span> &middot;{' '}
                Outcome: <span className="font-medium">{conversation.outcome}</span>
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg p-3">
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" /> Knowledge Base Citation
              </p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {conversation.kb_article_id || 'None (Below threshold / N/A)'}
              </p>
              <p className="text-xs text-slate-600 mt-1 truncate">
                {conversation.kb_article_title || 'No grounded article matched'}
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg p-3">
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Ticket className="w-3.5 h-3.5" /> Ticket Information
              </p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {conversation.ticket_id || 'No Ticket Created'}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Status: <span className="font-mono">{conversation.ticket_status}</span>
              </p>
            </div>
          </div>

          {/* Decision Reasoning */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Decision Reasoning
            </h4>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-700 leading-relaxed">
              {conversation.reasoning}
            </div>
          </div>

          {/* Generated Response */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Assistant Response
            </h4>
            <div className="bg-indigo-50/50 border border-indigo-100 rounded-lg p-3.5 text-slate-800 leading-relaxed">
              {conversation.response}
            </div>
          </div>

          {/* Human Review / Override Form */}
          <div className="border-t border-slate-200 pt-5">
            <h4 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-600" />
              Review or Correct Decision
            </h4>

            <form onSubmit={handleOverride} className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
                  >
                    {(config?.categories || []).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
                  >
                    {(config?.priorities || []).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Outcome
                  </label>
                  <select
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
                  >
                    {(config?.outcomes || []).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Reviewer Name
                  </label>
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Override Reason (Required for Audit Trail)
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Reclassified after reviewing user device logs"
                    className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-1.5 text-xs text-rose-600">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{error}</span>
                </div>
              )}
              {successMsg && (
                <div className="text-xs text-emerald-700 font-medium">
                  {successMsg}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  {saving ? 'Saving...' : 'Apply Override & Log Audit'}
                </button>
              </div>
            </form>

            {/* Audit Trail */}
            {conversation.overrides?.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Override Audit Trail ({conversation.overrides.length})
                </p>
                {conversation.overrides.map((ov, idx) => (
                  <div
                    key={idx}
                    className="border border-slate-200 rounded-lg p-3 bg-white text-xs space-y-1"
                  >
                    <div className="flex justify-between text-slate-500">
                      <span className="font-semibold text-slate-800">
                        {ov.admin_name}
                      </span>
                      <span>{new Date(ov.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-700">
                      <span className="font-medium">Reason:</span> {ov.reason}
                    </p>
                    <div className="text-slate-600 font-mono text-[11px] space-y-0.5">
                      <div>
                        Changed:{' '}
                        {Object.keys(ov.new_values)
                          .map(
                            (k) =>
                              `${k}: "${ov.previous_values[k]}" -> "${ov.new_values[k]}"`
                          )
                          .join(' | ')}
                      </div>
                      {ov.original_decision && ov.new_decision && (
                        <div className="text-slate-500">
                          Original: {ov.original_decision.category} / {ov.original_decision.priority} / {ov.original_decision.outcome} &rarr; New: {ov.new_decision.category} / {ov.new_decision.priority} / {ov.new_decision.outcome}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
