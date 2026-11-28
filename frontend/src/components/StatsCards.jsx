import React from 'react';
import { MessageCircle, CheckCircle2, Ticket, ShieldAlert } from 'lucide-react';

export default function StatsCards({ stats, loading }) {
  const cards = [
    {
      label: 'Total Conversations',
      value: stats?.total_conversations ?? 0,
      sub: 'Logged & redacted',
      icon: MessageCircle,
      iconBg: 'bg-slate-100 text-slate-700',
    },
    {
      label: 'Answered',
      value: stats?.answered ?? 0,
      sub: 'Grounded in KB',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Tickets Raised',
      value: stats?.tickets_raised ?? 0,
      sub: `${stats?.open_tickets ?? 0} open in queue`,
      icon: Ticket,
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Refused',
      value: stats?.refused ?? 0,
      sub: 'Policy / scope guardrails',
      icon: ShieldAlert,
      iconBg: 'bg-rose-50 text-rose-700',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex items-start justify-between"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                {card.label}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1.5">
                {loading ? '—' : card.value}
              </p>
              <p className="text-xs text-slate-500 mt-1">{card.sub}</p>
            </div>
            <div className={`p-2.5 rounded-lg ${card.iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
