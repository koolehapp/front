import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || `${window.location.origin}/api`;

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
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

  async toggleMembership(id) {
    const response = await api.post(`/groups/${id}/toggle_membership/`);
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
