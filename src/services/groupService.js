import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const groupService = {
  async getGroups() {
    const response = await api.get('/groups/');
    return response.data;
  },

  async createGroup(data) {
    const response = await api.post('/groups/', data);
    return response.data;
  },

  async getGroup(id) {
    const response = await api.get(`/groups/${id}/`);
    return response.data;
  },

  async joinGroup(id) {
    const response = await api.post(`/groups/${id}/join/`);
    return response.data;
  },

  async leaveGroup(id) {
    const response = await api.post(`/groups/${id}/leave/`);
    return response.data;
  },

  async getAssignments() {
    const response = await api.get('/assignments/');
    return response.data;
  },

  async createAssignment(data) {
    const response = await api.post('/assignments/', data);
    return response.data;
  },

  async approveAssignment(id) {
    const response = await api.post(`/assignments/${id}/approve/`);
    return response.data;
  },
};
