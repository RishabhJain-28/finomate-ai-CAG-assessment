export interface Policy {
  id: string;
  slug: string;
  name: string;
  description?: string;
  provider: string;
  resourceType: string;
  isActive: boolean;
  hasYaml?: boolean;
  yamlContent?: string;
  createdAt: string;
  updatedAt: string;
  _count?: { scanRuns: number };
  scanRuns?: ScanRunSummary[];
}

export type ScanStatus = 'QUEUED' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'PARTIAL';

export interface ScanRunSummary {
  id: string;
  region: string;
  status: ScanStatus;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  resourceCount: number;
  errorMessage?: string;
}

export interface ScanRun {
  id: string;
  policyId?: string;
  policy?: { id: string; name: string; slug: string; resourceType?: string; provider?: string };
  runScope: string;
  provider: string;
  accountId?: string;
  region: string;
  mode: string;
  status: ScanStatus;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  resourceCount: number;
  errorMessage?: string;
  createdAt: string;
}

export interface ScanResource {
  id: string;
  scanRunId: string;
  resourceId: string;
  resourceName?: string;
  resourceType: string;
  region?: string;
  tags?: Record<string, string>;
  metadata: Record<string, unknown>;
  createdAt: string;
  scanRun?: ScanRun;
}

export interface Overview {
  totalEvaluations: number;
  totalFlaggedResources: number;
  breakdownByPolicy: { policyId: string; name: string; count: number }[];
  breakdownByResourceType: { resourceType: string; count: number }[];
  evaluationsOverTime: { date: string; count: number }[];
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface SingleResponse<T> {
  data: T;
}

export interface Capabilities {
  mockMode: boolean;
  realMode: boolean;
  awsCredentialsPresent: boolean;
}
