import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildApiUrl,
  normalizeApiBaseUrl,
  resolveApiBaseUrl,
  resolveSocketBaseUrl,
} from './config.ts';

test('normalizes root and already-prefixed API URLs', () => {
  assert.equal(
    normalizeApiBaseUrl('https://api.example.com'),
    'https://api.example.com/api',
  );
  assert.equal(
    normalizeApiBaseUrl('https://api.example.com/api/'),
    'https://api.example.com/api',
  );
  assert.equal(
    normalizeApiBaseUrl('https://api.example.com/api/api'),
    'https://api.example.com/api',
  );
});

test('prefers NEXT_PUBLIC_API_URL and supports the legacy base URL', () => {
  assert.equal(
    resolveApiBaseUrl({
      apiUrl: 'https://api.example.com/api',
      legacyApiBaseUrl: 'https://legacy.example.com',
    }),
    'https://api.example.com/api',
  );
  assert.equal(
    resolveApiBaseUrl({ legacyApiBaseUrl: 'https://api.example.com' }),
    'https://api.example.com/api',
  );
});

test('defaults to the local or production API origin by environment', () => {
  assert.equal(
    resolveApiBaseUrl({ nodeEnv: 'development' }),
    'http://localhost:3001/api',
  );
  assert.equal(
    resolveApiBaseUrl({ nodeEnv: 'production' }),
    'https://src-management-backend.onrender.com/api',
  );
});

test('appends endpoint paths without duplicating the API prefix', () => {
  assert.equal(
    buildApiUrl(
      resolveApiBaseUrl({ apiUrl: 'https://api.example.com/api' }),
      '/auth/login',
    ),
    'https://api.example.com/api/auth/login',
  );
});

test('derives the Socket.IO origin without an API path suffix', () => {
  assert.equal(
    resolveSocketBaseUrl(undefined, 'https://api.example.com/api'),
    'https://api.example.com',
  );
  assert.equal(
    resolveSocketBaseUrl('https://socket.example.com/api', 'https://api.example.com/api'),
    'https://socket.example.com',
  );
});
