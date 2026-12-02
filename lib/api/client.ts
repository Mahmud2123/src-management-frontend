// lib/api/client.ts
// Canonical axios client for frontend

import axios, {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from 'axios';
import { getApiBaseUrl } from './config';

const isBrowser = typeof window !== 'undefined';

const apiClient: AxiosInstance = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  timeout: 15000,
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (isBrowser) {
      try {
        const token = localStorage.getItem('src_token');
        if (token && token !== 'null' && token !== 'undefined' && config.headers) {
          config.headers.set('Authorization', `Bearer ${token}`);
        }
      } catch {
        // Storage may be unavailable in restricted browser contexts.
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthenticationRequest =
      url.includes('/auth/login') || url.includes('/auth/logout');

    if (status === 401 && isBrowser && !isAuthenticationRequest) {
      window.dispatchEvent(
        new CustomEvent('auth:unauthorized', { detail: { url } }),
      );
    }

    if (
      status === 503 &&
      (error.response?.data as { maintenance?: boolean; code?: string } | undefined)
        ?.maintenance === true &&
      isBrowser
    ) {
      window.dispatchEvent(
        new CustomEvent('system:maintenance', { detail: { url } }),
      );
      if (window.location.pathname !== '/maintenance') {
        window.location.assign('/maintenance');
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;

export const canEditUsers = (role: string) => role === 'SUPER_ADMIN';
export const canCreateUsers = (role: string) => role === 'SUPER_ADMIN' || role === 'CLASS_REP';
export const canAssignDepartments = (role: string) => role === 'SUPER_ADMIN';

export const getErrorMessage = (errorData: any): string => {
  if (!errorData) return 'An unexpected error occurred.';
  if (typeof errorData.message === 'string') return errorData.message;
  if (Array.isArray(errorData.message)) return errorData.message.join('. ');
  if (typeof errorData.message === 'object' && errorData.message !== null) {
    const firstKey = Object.keys(errorData.message)[0];
    if (firstKey && Array.isArray(errorData.message[firstKey])) {
      return errorData.message[firstKey][0] || 'Validation error';
    }
    return JSON.stringify(errorData.message);
  }
  if (typeof errorData === 'string') return errorData;
  if (typeof errorData.error === 'string') return errorData.error;
  if (typeof errorData.statusCode === 'number') {
    const messages: Record<number, string> = {
      400: 'Invalid request. Please check your input.',
      401: 'Please log in to continue.',
      403: 'You do not have permission to perform this action.',
      404: 'The requested resource was not found.',
      409: 'The request conflicts with existing data.',
      422: 'The submitted data is invalid.',
      500: 'Server error. Please try again later.',
    };
    return messages[errorData.statusCode] || `Request failed with status ${errorData.statusCode}.`;
  }
  return 'An unexpected error occurred.';
};

