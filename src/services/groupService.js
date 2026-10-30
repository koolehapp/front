import { backendApi } from './backendApi';

export const groupService = {
  async getGroups() {
    return backendApi.groups.list();
  },

  async createGroup(data) {
    return backendApi.groups.create(data);
  },

  async getGroup(id) {
    return backendApi.groups.retrieve(id);
  },

  async joinGroup(id) {
    return backendApi.groups.join(id);
  },

  async leaveGroup(id) {
    return backendApi.groups.leave(id);
  },

  async getGroupMembers(id) {
    return backendApi.groups.members(id);
  },

  async getAssignments() {
    return backendApi.assignments.list();
  },

  async createAssignment(data) {
    return backendApi.assignments.create(data);
  },

  async approveAssignment(id) {
    return backendApi.assignments.approve(id);
  },
};
