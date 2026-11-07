import { api } from './api';
import { pageQuery } from '../utils/pagination';

const request = (endpoint, method = 'GET', data = null) =>
  api(endpoint, method, data);

const normalizeQuery = (query = {}) => {
  const entries = Object.entries(query).filter(
    ([, value]) => value !== undefined && value !== null && value !== '',
  );

  if (!entries.length) return '';
  return `?${new URLSearchParams(entries).toString()}`;
};

const createResource = (basePath) => ({
  list: (query = {}) => request(`${basePath}/${normalizeQuery(pageQuery(query))}`),
  create: (data) => request(`${basePath}/`, 'POST', data),
  retrieve: (id) => request(`${basePath}/${encodeURIComponent(id)}/`),
  update: (id, data) =>
    request(`${basePath}/${encodeURIComponent(id)}/`, 'PUT', data),
  partialUpdate: (id, data) =>
    request(`${basePath}/${encodeURIComponent(id)}/`, 'PATCH', data),
  destroy: (id) => request(`${basePath}/${encodeURIComponent(id)}/`, 'DELETE'),
});

export const backendApi = {
  auth: {
    token: (credentials) => request('/auth/login/', 'POST', credentials),
    register: (data) => request('/auth/registration/', 'POST', data),
    verifyEmail: (key) => request('/auth/registration/verify-email/', 'POST', { key }),
    resendEmail: (email) => request('/auth/registration/resend-email/', 'POST', { email }),
    logout: () => request('/auth/logout/', 'POST', {}),
    google: (payload) => request('/auth/google/', 'POST', payload),
  },

  home: (query = {}) => request(`/home/${normalizeQuery(query)}`),

  assignments: {
    ...createResource('/assignments'),
    submit: (id) => request(`/assignments/${encodeURIComponent(id)}/submit/`, 'POST', {}),
    publish: (id) => request(`/assignments/${encodeURIComponent(id)}/publish/`, 'POST', {}),
    reject: (id, reason) => request(`/assignments/${encodeURIComponent(id)}/reject/`, 'POST', { reason }),
    progress: (id, is_done) => request(`/assignments/${encodeURIComponent(id)}/progress/`, 'PUT', { is_done }),
    approve: (id, data = {}) =>
      request(`/assignments/${encodeURIComponent(id)}/approve/`, 'POST', data),
  },

  categories: {
    ...createResource('/categories'),
    decks: (id) => request(`/categories/${encodeURIComponent(id)}/decks/`),
  },

  decks: {
    ...createResource('/decks'),
    reading: (code) => request(`/decks/${encodeURIComponent(code)}/reading/`),
    submit: (code) => request(`/decks/${encodeURIComponent(code)}/submit/`, 'POST', {}),
    publish: (code) => request(`/decks/${encodeURIComponent(code)}/publish/`, 'POST', {}),
    reject: (code, reason) => request(`/decks/${encodeURIComponent(code)}/reject/`, 'POST', { reason }),
    toggleFollow: (code, data = {}) =>
      request(`/decks/${encodeURIComponent(code)}/toggle_follow/`, 'POST', data),
  },

  flashcards: {
    ...createResource('/flashcards'),
    bulkAdd: (data) => request('/flashcards/bulk_add/', 'POST', data),
  },

  groups: {
    ...createResource('/groups'),
    inviteLinks: (id) => request(`/groups/${encodeURIComponent(id)}/invite-links/`),
    createInviteLink: (id, data) => request(`/groups/${encodeURIComponent(id)}/invite-links/`, 'POST', data),
    revokeInviteLink: (id, linkId) => request(`/groups/${encodeURIComponent(id)}/invite-links/${encodeURIComponent(linkId)}/revoke/`, 'POST', {}),
    schedule: (id) => request(`/groups/${encodeURIComponent(id)}/schedule/`),
    saveSchedule: (id, data) => request(`/groups/${encodeURIComponent(id)}/schedule/`, 'PUT', data),
    day: (id, query = {}) => request(`/groups/${encodeURIComponent(id)}/schedule/day/${normalizeQuery(query)}`),
    join: (id, data = null) =>
      request(`/groups/${encodeURIComponent(id)}/join/`, 'POST', data),
    leave: (id, data = null) =>
      request(`/groups/${encodeURIComponent(id)}/leave/`, 'POST', data),
    members: (id) => request(`/groups/${encodeURIComponent(id)}/members/`),
    manageMember: (id, membershipId, data) =>
      request(`/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(membershipId)}/`, 'PATCH', data),
    removeMember: (id, membershipId) =>
      request(`/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(membershipId)}/`, 'DELETE'),
    invitations: (id) => request(`/groups/${encodeURIComponent(id)}/invitations/`),
    createInvitation: (id, data) =>
      request(`/groups/${encodeURIComponent(id)}/invitations/`, 'POST', data),
  },

  subjects: createResource('/subjects'),

  inviteLinks: {
    preview: (token) => request(`/invite-links/${encodeURIComponent(token)}/`),
    accept: (token) => request(`/invite-links/${encodeURIComponent(token)}/accept/`, 'POST', {}),
  },

  invitations: {
    ...createResource('/invitations'),
    accept: (id) => request(`/invitations/${encodeURIComponent(id)}/accept/`, 'POST', {}),
    revoke: (id) => request(`/invitations/${encodeURIComponent(id)}/revoke/`, 'POST', {}),
  },

  resources: {
    ...createResource('/resources'),
    download: (id, preview = false) =>
      api(`/resources/${encodeURIComponent(id)}/download/${preview ? '?preview=true' : ''}`, 'GET', null, { responseType: 'blob' }),
  },

  study: {
    enrollment: (code, is_active) => request(`/study/${encodeURIComponent(code)}/enrollment/`, 'PUT', { is_active }),
    reveal: (turn_id) => request('/study/reveal/', 'POST', { turn_id }),
    settings: () => request('/study/settings/'),
    saveSettings: (data) => request('/study/settings/', 'PUT', data),
    history: (query = {}) => request(`/study/history/${normalizeQuery(pageQuery(query))}`),
    dueCards: () => request('/study/due_cards/'),
    dueCardsByDeck: (id) =>
      request(`/study/${encodeURIComponent(id)}/due_cards/`),
    review: (id, data) =>
      request(`/study/${encodeURIComponent(id)}/review/`, 'POST', data),
  },

  profile: {
    me: () => request('/users/me/'),
    updateMe: (data) => request('/users/me/', 'PATCH', data),
  },

  schema: {
    get: (query = {}) => request(`/schema/${normalizeQuery(query)}`),
  },
};
