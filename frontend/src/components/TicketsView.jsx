import React from 'react';
import { Ticket, Inbox } from 'lucide-react';

export default function TicketsView({ tickets, loading }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Ticket className="w-4 h-4 text-amber-600" />
            IT Service Tickets
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tracks open tickets, duplicate prevention, and idempotency-reconciled tickets.
          </p>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
          {tickets.length} Total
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
                <th className="py-3 px-4">Assignee</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {tickets.map((t) => (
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
                  <td className="py-3 px-4 text-slate-600">{t.assignee}</td>
                  <td className="py-3 px-4">
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(t.created_at).toLocaleString()}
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
