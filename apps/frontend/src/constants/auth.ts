export const AUTH_MODES = {
  LOGIN: 'login',
  REGISTER: 'register',
} as const;

export const AUTH_STORAGE_KEYS = {
  ACCESS_TOKEN: 'truco.accessToken',
  REFRESH_TOKEN: 'truco.refreshToken',
  USER: 'truco.user',
} as const;

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
