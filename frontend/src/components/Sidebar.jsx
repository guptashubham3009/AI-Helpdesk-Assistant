import React from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  Ticket,
  BookOpen,
  ShieldCheck,
  Cpu,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
  { id: 'chat', label: 'Employee Chat', icon: MessageSquare },
  { id: 'tickets', label: 'Tickets', icon: Ticket },
  { id: 'kb', label: 'Knowledge Base', icon: BookOpen },
];

export default function Sidebar({ activeTab, onTabChange, health }) {
  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0">
      <div>
        <div className="px-5 py-5 border-b border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-900 leading-tight">
              IT Helpdesk AI
            </h1>
            <p className="text-xs text-slate-500">Operations &amp; Security</p>
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 mb-1.5">
          <Cpu className="w-3.5 h-3.5 text-indigo-600" />
          <span>Engine Status</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span
            className={`w-2 h-2 rounded-full ${
              health?.status === 'ok' ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span>
            {health?.gemini_configured
              ? 'Gemini + Guardrails'
              : 'Deterministic Fallback'}
          </span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">
          PII masking &amp; policy checks run in code
        </p>
      </div>
    </aside>
  );
}
