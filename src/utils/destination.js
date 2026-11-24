const KEY = 'kooleh:invite-destination';
export const safeInviteDestination = (value) => typeof value === 'string' && /^\/invite\/[A-Za-z0-9_-]{40,64}$/.test(value) ? value : null;
export function rememberInvite(value) {
  const destination = safeInviteDestination(value);
  if (destination) localStorage.setItem(KEY, destination);
  return destination;
}
export function pendingInvite() { return safeInviteDestination(localStorage.getItem(KEY)); }
export function clearInvite() { localStorage.removeItem(KEY); }
export function loginDestination() { return pendingInvite() || '/'; }
