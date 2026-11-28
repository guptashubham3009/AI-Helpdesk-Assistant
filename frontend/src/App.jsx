import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Plus } from 'lucide-react';
import {
  fetchConfig,
  fetchConversations,
  fetchEmployees,
  fetchHealth,
  fetchKbArticles,
  fetchStats,
  fetchTickets,
} from './api/client';
import Sidebar from './components/Sidebar';
import StatsCards from './components/StatsCards';
import ConversationsTable from './components/ConversationsTable';
import ConversationDetailModal from './components/ConversationDetailModal';
import EmployeeChat from './components/EmployeeChat';
import TicketsView from './components/TicketsView';
import KnowledgeBaseView from './components/KnowledgeBaseView';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [config, setConfig] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [kbArticles, setKbArticles] = useState([]);
  const [stats, setStats] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    category: 'All',
    priority: 'All',
    outcome: 'All',
  });

  const loadStaticData = useCallback(async () => {
    try {
      const [h, cfg, emps, kb] = await Promise.all([
        fetchHealth(),
        fetchConfig(),
        fetchEmployees(),
        fetchKbArticles(),
      ]);
      setHealth(h);
      setConfig(cfg);
      setEmployees(emps);
      setKbArticles(kb);
    } catch (err) {
      console.error('Failed to load initial config:', err);
    }
  }, []);

  const loadDynamicData = useCallback(async () => {
    setLoading(true);
    try {
      const [h, st, convs, tix] = await Promise.all([
        fetchHealth(),
        fetchStats(),
        fetchConversations(filters),
        fetchTickets(),
      ]);
      setHealth(h);
      setStats(st);
      setConversations(convs);
      setTickets(tix);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadStaticData();
  }, [loadStaticData]);

  useEffect(() => {
    loadDynamicData();
  }, [loadDynamicData]);

  const handleConversationUpdated = (updatedConv) => {
    setSelectedConversation(updatedConv);
    loadDynamicData();
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} health={health} />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              {activeTab === 'dashboard' && 'IT Support Overview'}
              {activeTab === 'chat' && 'Chat with IT Support'}
              {activeTab === 'tickets' && 'IT Service Tickets'}
              {activeTab === 'kb' && 'Approved IT Articles'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={loadDynamicData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            {activeTab !== 'chat' && (
              <button
                onClick={() => setActiveTab('chat')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                New Support Request
              </button>
            )}
          </div>
        </header>

        <main className="p-6 space-y-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <>
              <StatsCards stats={stats} loading={loading} />
              <ConversationsTable
                conversations={conversations}
                loading={loading}
                filters={filters}
                onFilterChange={setFilters}
                config={config}
                onSelectConversation={setSelectedConversation}
              />
            </>
          )}

          {activeTab === 'chat' && (
            <EmployeeChat
              employees={employees}
              onMessageProcessed={loadDynamicData}
            />
          )}

          {activeTab === 'tickets' && (
            <TicketsView tickets={tickets} stats={stats} loading={loading} />
          )}

          {activeTab === 'kb' && <KnowledgeBaseView articles={kbArticles} />}
        </main>
      </div>

      {selectedConversation && (
        <ConversationDetailModal
          conversation={selectedConversation}
          config={config}
          onClose={() => setSelectedConversation(null)}
          onUpdated={handleConversationUpdated}
        />
      )}
    </div>
  );
}
