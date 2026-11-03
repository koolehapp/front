import { api } from './api';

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
  list: (query = {}) => request(`${basePath}/${normalizeQuery(query)}`),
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
    token: (credentials) => request('/auth-token/', 'POST', credentials),
    google: (payload) => request('/auth/google/', 'POST', payload),
  },

  assignments: {
    ...createResource('/assignments'),
    approve: (id, data = {}) =>
      request(`/assignments/${encodeURIComponent(id)}/approve/`, 'POST', data),
  },

  categories: {
    ...createResource('/categories'),
    decks: (id) => request(`/categories/${encodeURIComponent(id)}/decks/`),
  },

  decks: {
    ...createResource('/decks'),
    list: (query = {}) => request(`/decks/${normalizeQuery(query)}`),
    toggleFollow: (code, data = {}) =>
      request(`/decks/${encodeURIComponent(code)}/toggle_follow/`, 'POST', data),
  },

  flashcards: {
    ...createResource('/flashcards'),
    bulkAdd: (data) => request('/flashcards/bulk_add/', 'POST', data),
  },

  groups: {
    ...createResource('/groups'),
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
