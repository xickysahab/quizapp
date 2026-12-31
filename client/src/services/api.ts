import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: API_URL,
  // Under a heavy answer burst a request can queue for a long time. Failing at 20s
  // frees the browser connection instead of leaving it hanging indefinitely.
  timeout: 20000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const path = window.location.pathname;
      const isHostRoute =
        path.startsWith('/dashboard') ||
        path.startsWith('/events') ||
        path.startsWith('/host') ||
        path.startsWith('/admin');
      if (isHostRoute) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

/** The server's own message for a failed request, or a fallback in plain words. */
export const messageOf = (error: unknown, fallback: string): string =>
  (axios.isAxiosError(error) && error.response?.data?.message) || fallback;

export default api;
