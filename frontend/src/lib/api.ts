import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

export const api = axios.create({
  baseURL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Policies ──────────────────────────────────────────────────────────────────

export const policiesApi = {
  list: (params?: { page?: number; pageSize?: number }) => api.get('/api/policies', { params }),

  get: (id: string) => api.get(`/api/policies/${id}`),
};

// ── Scans ─────────────────────────────────────────────────────────────────────

export interface CreateScanPayload {
  policyId: string;
  region: string;
  provider?: string;
  accountId?: string;
  mode?: string;
}

export interface CreateBatchScanPayload {
  policyIds?: string[];
  runAll?: boolean;
  region: string;
  provider?: string;
  mode?: string;
}

export const scansApi = {
  create: (payload: CreateScanPayload) => api.post('/api/scans', payload),

  createBatch: (payload: CreateBatchScanPayload) =>
    api.post<{ scanRunIds: string[]; count: number }>('/api/scans/batch', payload),

  list: (params?: {
    policyId?: string;
    status?: string;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
  }) => api.get('/api/scans', { params }),

  get: (id: string) => api.get(`/api/scans/${id}`),

  getResources: (id: string, params?: { page?: number; pageSize?: number }) =>
    api.get(`/api/scans/${id}/resources`, { params }),

  getResource: (scanId: string, resourceId: string) =>
    api.get(`/api/scans/${scanId}/resources/${resourceId}`),
};

// ── Overview ──────────────────────────────────────────────────────────────────

export const overviewApi = {
  get: () => api.get('/api/overview'),
};

// ── Capabilities ──────────────────────────────────────────────────────────────

export const capabilitiesApi = {
  get: () => api.get('/api/capabilities'),
};
