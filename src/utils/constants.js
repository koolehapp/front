export const GOOGLE_AUTH_URL = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${
  import.meta.env.VITE_GOOGLE_CLIENT_ID
}&redirect_uri=${window.location.origin}/oauth2/callback&response_type=code&scope=openid%20email%20profile&access_type=offline`.replace(/\s/g, '');

const API_URL = import.meta.env.VITE_API_URL || `${window.location.origin}/api`;
