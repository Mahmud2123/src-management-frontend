const LOCAL_API_ORIGIN = 'http://localhost:3001';
const PRODUCTION_API_ORIGIN = 'https://src-management-backend.onrender.com';

export interface ApiBaseUrlOptions {
  apiUrl?: string;
  legacyApiBaseUrl?: string;
  nodeEnv?: string;
}

export function normalizeApiBaseUrl(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, '');
  const withoutApiSuffix = trimmed.replace(/(?:\/api)+$/i, '');
  return `${withoutApiSuffix}/api`;
}

export function resolveApiBaseUrl({
  apiUrl,
  legacyApiBaseUrl,
  nodeEnv,
}: ApiBaseUrlOptions = {}): string {
  const configuredUrl = apiUrl?.trim() || legacyApiBaseUrl?.trim();
  if (configuredUrl) {
    return normalizeApiBaseUrl(configuredUrl);
  }

  return normalizeApiBaseUrl(
    nodeEnv === 'production' ? PRODUCTION_API_ORIGIN : LOCAL_API_ORIGIN,
  );
}

export function getApiBaseUrl(): string {
  return resolveApiBaseUrl({
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
    legacyApiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL,
    nodeEnv: process.env.NODE_ENV,
  });
}

export function getApiOrigin(): string {
  const fallbackOrigin =
    process.env.NODE_ENV === 'production'
      ? PRODUCTION_API_ORIGIN
      : LOCAL_API_ORIGIN;

  return new URL(getApiBaseUrl(), fallbackOrigin).origin;
}

export function getSocketBaseUrl(): string {
  return resolveSocketBaseUrl(
    process.env.NEXT_PUBLIC_SOCKET_URL,
    getApiBaseUrl(),
  );
}

export function resolveSocketBaseUrl(
  socketUrl?: string,
  apiBaseUrl?: string,
): string {
  const configuredUrl = socketUrl?.trim() || apiBaseUrl?.trim() || '';
  const baseUrl = configuredUrl
    .replace(/\/+$/, '')
    .replace(/(?:\/api)+$/i, '');

  if (baseUrl) {
    return baseUrl;
  }

  const fallbackOrigin =
    process.env.NODE_ENV === 'production'
      ? PRODUCTION_API_ORIGIN
      : LOCAL_API_ORIGIN;
  return new URL(getApiBaseUrl(), fallbackOrigin).origin;
}

export function buildApiUrl(apiBaseUrl: string, path: string): string {
  return `${apiBaseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

export function getApiUrl(path: string): string {
  return buildApiUrl(getApiBaseUrl(), path);
}
