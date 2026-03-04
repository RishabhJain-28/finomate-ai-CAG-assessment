// ─── Queue ────────────────────────────────────────────────────────────────────

export const SCAN_QUEUE = 'scan-runs';
export const SCAN_JOB_NAME = 'execute';

// ─── BullMQ job defaults ──────────────────────────────────────────────────────

export const BULLMQ_JOB_DEFAULTS = {
  attempts: 1,
  removeOnComplete: 50,
  removeOnFail: 50,
} as const;

// ─── Scan domain values ───────────────────────────────────────────────────────

export const ScanMode = {
  MOCK: 'mock',
  REAL: 'real',
} as const;
export type ScanMode = (typeof ScanMode)[keyof typeof ScanMode];

export const CloudProvider = {
  AWS: 'aws',
} as const;
export type CloudProvider = (typeof CloudProvider)[keyof typeof CloudProvider];

export const RunScope = {
  SINGLE: 'single',
} as const;
export type RunScope = (typeof RunScope)[keyof typeof RunScope];

// ─── Environment variable names ───────────────────────────────────────────────

export const ENV = {
  PORT: 'PORT',
  REDIS_HOST: 'REDIS_HOST',
  REDIS_PORT: 'REDIS_PORT',
  POLICIES_DIR: 'POLICIES_DIR',
  MOCK_DATA_DIR: 'MOCK_DATA_DIR',
  STALE_SCAN_TIMEOUT_MS: 'STALE_SCAN_TIMEOUT_MS',
  SCAN_WORKER_CONCURRENCY: 'SCAN_WORKER_CONCURRENCY',
  AWS_ACCESS_KEY_ID: 'AWS_ACCESS_KEY_ID',
  AWS_SECRET_ACCESS_KEY: 'AWS_SECRET_ACCESS_KEY',
  AWS_PROFILE: 'AWS_PROFILE',
} as const;

// ─── Default values ───────────────────────────────────────────────────────────

export const DEFAULTS = {
  PORT: 8080,
  REDIS_HOST: 'localhost',
  REDIS_PORT: 6379,
  PAGE: 1,
  PAGE_SIZE: 20,
  STALE_SCAN_TIMEOUT_MS: 300_000,
  CUSTODIAN_TIMEOUT_MS: 5 * 60 * 1000,
  SCAN_WORKER_CONCURRENCY: 1,
} as const;

// ─── Custodian ────────────────────────────────────────────────────────────────

export const CUSTODIAN_TMPDIR_PREFIX = 'c7n-';
