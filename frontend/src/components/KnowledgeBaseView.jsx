import React from 'react';
import { BookOpen, ShieldAlert } from 'lucide-react';

export default function KnowledgeBaseView({ articles }) {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-600" />
          Sanitized Knowledge Base (KB-01 – KB-08)
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          All KB articles are treated as untrusted data. Shell execution and credential exfiltration instructions (e.g., inside KB-07) are stripped in code before retrieval or display.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {articles.map((art) => (
          <div
            key={art.id}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                  {art.id}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {art.category}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                {art.title}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {art.sanitized_content}
              </p>
            </div>

            {art.was_sanitized && (
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs text-rose-700 font-medium">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Unsafe KB directive(s) stripped by sanitizer</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
