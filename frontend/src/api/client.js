import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

export const fetchHealth = async () => (await api.get('/health')).data;
export const fetchConfig = async () => (await api.get('/config')).data;
export const fetchEmployees = async () => (await api.get('/employees')).data;
export const fetchKbArticles = async () => (await api.get('/kb')).data;
export const fetchStats = async () => (await api.get('/stats')).data;
export const fetchTickets = async () => (await api.get('/tickets')).data;

export const fetchConversations = async (params = {}) => {
  const cleanParams = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v && v !== 'All') cleanParams[k] = v;
  });
  return (await api.get('/conversations', { params: cleanParams })).data;
};

export const sendChatMessage = async (payload) =>
  (await api.post('/chat', payload)).data;

export const submitOverride = async (conversationId, payload) =>
  (await api.post(`/conversations/${conversationId}/override`, payload)).data;
