# Architecture Overview — Cloud Asset Governance (CAG)

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        User Browser                             │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              React SPA (port 3000)                      │   │
│  │                                                         │   │
│  │  Overview → Policies → Scans → Resources                │   │
│  │        RunScanDialog (single → POST /api/scans,         │   │
│  │                       batch  → POST /api/scans/batch)   │   │
│  └────────────────────┬────────────────────────────────────┘   │
└───────────────────────┼─────────────────────────────────────────┘
                        │ HTTP (axios)
                        ▼
┌─────────────────────────────────────────────────────────────────┐
│              NestJS Backend (port 8080)                         │
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ PoliciesModule│  │  ScansModule │  │   OverviewModule     │  │
│  │              │  │              │  │                      │  │
│  │ GET /policies│  │ POST /scans  │  │  GET /overview       │  │
│  │ GET /policies│  │ GET  /scans  │  │  (aggregate SQL)     │  │
│  │       /:id   │  │ GET  /:id    │  └──────────────────────┘  │
│  └──────────────┘  │ GET  /:id/   │                            │
│                    │   resources  │  ┌──────────────────────┐  │
│  ┌──────────────┐  └──────┬───────┘  │   SeedService        │  │
│  │ PrismaModule │         │          │ (OnApplicationBoot.) │  │
│  │ (global)     │         │ enqueue  │ reads /policies/*.yml│  │
│  └──────┬───────┘         │          │ upserts Policy rows  │  │
│         │                 ▼          └──────────────────────┘  │
│         │       ┌──────────────────┐                           │
│         │       │  BullMQ Queue    │  ┌──────────────────────┐ │
│         │       │  "scan-runs"     │  │ScanReconciliation    │ │
│         │       └──────┬───────────┘  │Service (@Cron/5min)  │ │
│         │              │ job picked   │                      │ │
│         │              ▼             │ re-enqueue QUEUED    │ │
│         │       ┌──────────────────┐  │ fail stale RUNNING   │ │
│         │       │ ScanRunnerService│  └──────────────────────┘ │
│         │       │ (WorkerHost)     │                           │
│         │       │  1. RUNNING      │  ┌────────────────────┐  │
│         │       │  2. read mock or │  │ResourceParserService│  │
│         │       │     run custodian├──►│                    │  │
│         │       │  3. parse        │  │ extractId()        │  │
│         │       │  4. store        │  │ extractName()      │  │
│         │       │  5. SUCCESS      │  │ extractTags()      │  │
│         │       └─────┬────────────┘  │ extractRegion()    │  │
│         │             │               └────────────────────┘  │
└─────────┼─────────────┼────────────────────────────────────────┘
          │             │
          ▼             ▼
┌─────────────────────────────────────────────────────────────────┐
│              PostgreSQL (port 5432)                             │
│                                                                 │
│   Policy ──< ScanRun ──< ScanResource                          │
│                                                                 │
│   Policy:       id, slug, name, resourceType, yamlContent      │
│   ScanRun:      id, policyId, region, status, resourceCount    │
│   ScanResource: id, scanRunId, resourceId, tags, metadata      │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│              Redis (port 6379)                                  │
│                                                                 │
│   BullMQ queue transport — ephemeral active-job store          │
│   PostgreSQL is the source of truth; Redis is rebuilt on       │
│   restart via ScanReconciliationService.                       │
└─────────────────────────────────────────────────────────────────┘
          ▲
          │ (read-only mounts)
┌─────────────────────────────────────────────────────────────────┐
│   Host Filesystem                                               │
│                                                                 │
│   /policies/*.yml   →  mounted at /policies in backend         │
│   /mock/runs/*.json →  mounted at /mock/runs in backend        │
└─────────────────────────────────────────────────────────────────┘
```

---

## Scan Pipeline

### Single-policy scan

```
User clicks "Run Scan" (single policy)
        │
        ▼
POST /api/scans { policyId, region, mode }
        │
        ▼
ScansService.create()
  ├─ Validate policyId exists
  ├─ INSERT ScanRun { status: QUEUED }
  └─ scanQueue.add("execute", { scanRunId }, { jobId: scanRunId })
              │
              │ (BullMQ Worker picks up job — non-blocking)
              ▼
        ScanRunnerService.process(job)
          └─ executeScan(scanRunId)
               ├─ UPDATE ScanRun { status: RUNNING }
               ├─ mode=mock:  read /mock/runs/<slug>.json
               │  mode=real:  CustodianExecutorService.execute()
               │                └─ spawn("custodian", [...]) w/ 5min timeout
               ├─ ResourceParserService.parseResources(raw, context)
               │     ├─ extract resourceId (InstanceId / VolumeId / ...)
               │     ├─ extract resourceName (from Tags.Name)
               │     ├─ extract region (Region / AvailabilityZone-1)
               │     ├─ normalize tags (Array→Object or passthrough)
               │     └─ store full raw as metadata
               ├─ INSERT ScanResource[] (bulk createMany)
               └─ UPDATE ScanRun { status: SUCCESS, resourceCount, durationMs }
```

### Batch / Run-All scan

```
User clicks "Run All" (or enables "Run all policies" toggle in dialog)
        │
        ▼
POST /api/scans/batch { runAll: true, region, mode }
  — or —
POST /api/scans/batch { policyIds: ["id1","id2",...], region, mode }
        │
        ▼
ScansService.createBatch()
  ├─ runAll=true  → SELECT Policy WHERE isActive=true → collect ids
  │  runAll=false → use provided policyIds
  ├─ Guard: throw 400 if no policies resolved
  └─ Promise.all(policyIds.map(id → ScansService.create({ id, region, mode })))
       └─ each create() INSERTs a ScanRun + enqueues a BullMQ job (idempotent)
              │
              ▼ (N independent jobs, processed up to SCAN_WORKER_CONCURRENCY at a time)
        ScanRunnerService.process(job)   ← same worker pipeline as single-policy
              └─ ... (see single-policy pipeline above)
        │
        ▼
Returns { scanRunIds: string[], count: number }
UI navigates to /scans (Scan History) to observe all N runs
```

**Key properties of batch execution:**

| Property      | Detail                                                                       |
| ------------- | ---------------------------------------------------------------------------- |
| Parallelism   | Controlled by `SCAN_WORKER_CONCURRENCY` env var (default: 1)                 |
| Isolation     | Each policy gets its own `ScanRun` row and BullMQ job                        |
| Idempotency   | `jobId: scanRunId` prevents double-enqueue if batch is retried               |
| Failure scope | One policy failing does not affect others — each job fails independently     |
| Observability | All N runs appear in Scan History; each has its own status and resource list |

---

## Crash Recovery (Reconciliation Cron)

`ScanReconciliationService` runs every 5 minutes via `@nestjs/schedule`:

```
@Cron (every 5 minutes)
  ├─ Re-enqueue QUEUED scans
  │     SELECT ScanRun WHERE status=QUEUED
  │     └─ scanQueue.add(..., { jobId: id })   ← idempotent: BullMQ ignores
  │                                               duplicate jobIds already queued
  └─ Fail stale RUNNING scans
        UPDATE ScanRun
          SET status=FAILED, errorMessage="Scan stale: process likely crashed"
          WHERE status=RUNNING AND startedAt < NOW() - STALE_SCAN_TIMEOUT_MS
```

**Env vars:**

| Variable                  | Default  | Purpose                                                                                      |
| ------------------------- | -------- | -------------------------------------------------------------------------------------------- |
| `STALE_SCAN_TIMEOUT_MS`   | `300000` | Ms before a RUNNING scan is declared stale (matches custodian CLI timeout)                   |
| `SCAN_WORKER_CONCURRENCY` | `1`      | Max parallel scan jobs processed by `ScanRunnerService` — raise to process batch runs faster |

This service is the designated home for future `@Cron`-based scheduled scan triggers.

---

## Data Model

```
Policy
  id            UUID PK
  slug          UNIQUE  (derived from filename)
  name          STRING
  description   STRING?
  provider      STRING  ("aws")
  resourceType  STRING  ("ec2", "ebs", etc.)
  yamlContent   TEXT
  isActive      BOOL
  createdAt     TIMESTAMP
  updatedAt     TIMESTAMP

ScanRun
  id            UUID PK
  policyId      FK → Policy (nullable)
  runScope      STRING  ("single" | "batch")
  provider      STRING
  accountId     STRING?
  region        STRING
  mode          STRING  ("mock" | "real")
  status        ENUM (QUEUED|RUNNING|SUCCESS|FAILED|PARTIAL)
  startedAt     TIMESTAMP
  finishedAt    TIMESTAMP?
  durationMs    INT?
  resourceCount INT
  errorMessage  STRING?

ScanResource
  id            UUID PK
  scanRunId     FK → ScanRun (CASCADE DELETE)
  resourceId    STRING  (best-effort extracted)
  resourceName  STRING?
  resourceType  STRING
  region        STRING?
  tags          JSONB?  (normalized {key: value})
  metadata      JSONB   (full raw custodian object)
  createdAt     TIMESTAMP
```
