import { setDashboardCache } from './dashboardCache.js';

export const assignmentsChanged = () => {
  setDashboardCache(null);
  window.dispatchEvent(new Event('assignments:changed'));
};
