import React from 'react';
import { Ticket, Inbox } from 'lucide-react';

export default function TicketsView({ tickets, stats, loading }) {
  const totalTickets = stats?.total_tickets ?? tickets.length;
  const openTickets =
    stats?.open_tickets ?? tickets.filter((t) => t.status === 'Open').length;
  const newlyCreated =
    stats?.newly_created_tickets ??
    tickets.filter((t) => !String(t.idempotency_key || '').startsWith('seed-')).length;
  const preExisting =
    stats?.pre_existing_tickets ??
    tickets.filter((t) => String(t.idempotency_key || '').startsWith('seed-')).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Total Tickets
          </p>
          <p className="text-xl font-bold text-slate-900 mt-1">{totalTickets}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Open Tickets
          </p>
          <p className="text-xl font-bold text-emerald-700 mt-1">{openTickets}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Newly Created
          </p>
          <p className="text-xl font-bold text-amber-700 mt-1">{newlyCreated}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Pre-Existing
          </p>
          <p className="text-xl font-bold text-slate-700 mt-1">{preExisting}</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Ticket className="w-4 h-4 text-amber-600" />
            Ticket Queue
          </h2>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {totalTickets} Total
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading tickets...</div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center">
            <Inbox className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-600">No tickets found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Ticket ID</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Summary</th>
                  <th className="py-3 px-4">Origin</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => {
                  const isSeed = String(t.idempotency_key || '').startsWith('seed-');
                  return (
                    <tr key={t.ticket_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-amber-800">
                        {t.ticket_id}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{t.employee_name}</div>
                        <div className="text-xs text-slate-500">
                          {t.employee_id} &middot; {t.department}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{t.category}</td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                        {t.summary}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                            isSeed
                              ? 'bg-slate-50 text-slate-600 border-slate-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isSeed ? 'Pre-existing' : 'New'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(t.created_at).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
