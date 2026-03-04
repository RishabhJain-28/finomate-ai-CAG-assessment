[Ref](https://docs.google.com/document/d/1QH_w51iza1_8G1J9M7aLUwtRNvVAFRFHOUDTX1qVNe4/edit?tab=t.0)

[Demo](https://drive.google.com/file/d/1GLXTmXXCcuNlYsyPD2ZQfbPxc3c8sTOd/view?usp=sharing)

[Architecture](https://drive.google.com/file/d/18VE_2_hHs5AbMi8F4feBQNRpxWf8Dfiu/view?usp=sharing)

# Cloud Asset Governance (CAG) — Local PoC

A full-stack Cloud Custodian governance dashboard for evaluating and reporting on
AWS resources against pre-defined YAML policies.

Runs entirely in Docker. **Mock mode** (default) requires no AWS credentials.
**Real mode** executes actual Cloud Custodian scans when credentials are present.

---

## Tech Stack

| Layer         | Technology                              |
| ------------- | --------------------------------------- |
| Backend       | NestJS · Prisma · PostgreSQL . Redis    |
| Frontend      | React · Vite · Tailwind CSS · shadcn/ui |
| Charts        | Recharts                                |
| Infra         | Docker · docker-compose                 |
| Policy engine | Cloud Custodian (`c7n`)                 |

---

## Quick Start — Mock Mode (no credentials needed)

```bash
docker-compose up --build
```

| Service      | URL                            |
| ------------ | ------------------------------ |
| Frontend     | http://localhost:3000          |
| Backend API  | http://localhost:8080/api      |
| Swagger docs | http://localhost:8080/api/docs |
| PostgreSQL   | localhost:5432                 |
| Redis        | localhost:6379                 |

**First-boot flow:**

1. Postgres and Redis start and become healthy
2. Backend syncs the schema via `prisma db push`
3. Backend seeds all 5 YAML policies automatically on startup
4. Scan reconciliation cron starts (runs every 5 minutes)
5. Frontend is served from nginx on port 3000

---

## Real Mode — Cloud Custodian with AWS Credentials

Real mode runs `custodian run` in the backend container against your live AWS account.
Enable it by setting environment variables **before** `docker-compose up --build`.

### Create `.env` file in the project root

Create a `.env` file (never commit it — it is gitignored):

```dotenv
INSTALL_CUSTODIAN=true
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_DEFAULT_REGION=us-east-1
```

Then run:

```bash
docker-compose up --build
```

### How real mode works

| Step | Detail                                                                                                                                                                                          |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | The backend image is built with `INSTALL_CUSTODIAN=true`, which installs `c7n` into a Python virtualenv at `/opt/custodian`                                                                     |
| 2    | `GET /api/capabilities` returns `{ realMode: true }` when `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY` (or `AWS_PROFILE`) are detected in the server environment                               |
| 3    | The Run Scan dialog in the UI enables the **Real** mode option                                                                                                                                  |
| 4    | On submission, the backend spawns `custodian run --output-dir <tmpdir> --region <region> <policy.yml>`, reads `<tmpdir>/<policyName>/resources.json`, normalises the resources, and stores them |
| 5    | The temp output directory is deleted after parsing                                                                                                                                              |

**Required IAM permissions** depend on which policies are run (read-only `Describe*`/`List*` actions for the relevant resource type).

---

## Demo Walkthrough

1. **Open** http://localhost:3000 → Overview page (empty until scans run)
2. **Click "Run Scan"** → select a policy + region + mode → Submit
3. **Watch the scan** transition: `QUEUED → RUNNING → SUCCESS` (auto-refresh)
4. **Scan Detail** shows the flagged resources table
5. **Click a resource** → view normalised fields + full raw JSON metadata
6. **Overview page** updates with charts and policy breakdown

---

## Policies

Five pre-loaded AWS governance policies (scan-only — no destructive actions):

| File                         | Policy                        | Resource       |
| ---------------------------- | ----------------------------- | -------------- |
| `unused-ebs-volumes.yml`     | EBS volumes unattached > 30d  | `ebs`          |
| `untagged-ec2-instances.yml` | EC2 missing required tags     | `ec2`          |
| `old-rds-snapshots.yml`      | RDS manual snapshots > 90d    | `rds-snapshot` |
| `unattached-eip.yml`         | Elastic IPs not associated    | `eip`          |
| `s3-public-access.yml`       | S3 buckets with public access | `s3`           |

---

## Mock Mode

When `mode: "mock"` (the default), the backend reads pre-generated JSON from
`mock/runs/<policy-slug>.json` instead of contacting AWS. The output format
matches real Cloud Custodian output closely enough that the same parser handles both.

To add custom mock data: drop a JSON file at `mock/runs/<slug>.json` named after the
policy's YAML filename (without extension).

---

## Scan Queue & Crash Recovery

Scan execution is handled by a **BullMQ** queue backed by Redis (`ScanRunnerService` runs
as a BullMQ `WorkerHost` with concurrency=1).

A `ScanReconciliationService` cron runs **every 5 minutes** and:

1. **Re-enqueues** any `ScanRun` stuck in `QUEUED` status (e.g. after a backend crash)
2. **Marks as FAILED** any `ScanRun` in `RUNNING` status whose `startedAt` is older than
   `STALE_SCAN_TIMEOUT_MS` (default 5 minutes) — indicating the worker died mid-scan

This means scans are never silently lost. Redis is treated as ephemeral queue transport;
PostgreSQL is the authoritative job store.

---

## API Reference

Full interactive docs at **http://localhost:8080/api/docs** (Swagger).

```
GET  /api/capabilities                   Runtime capability flags (mock/real mode)
GET  /api/overview                       Aggregated stats + charts data
GET  /api/policies                       List all policies
GET  /api/policies/:id                   Policy detail + YAML + scan history
POST /api/scans                          Trigger scan run { policyId, region, mode }
GET  /api/scans                          Scan run list (filterable by policy/status/date)
GET  /api/scans/:id                      Scan run detail
GET  /api/scans/:id/resources            Flagged resources (paginated)
GET  /api/scans/:scanId/resources/:id    Single resource detail
```

---

## Environment Variables

| Variable                | Default      | Description                                                          |
| ----------------------- | ------------ | -------------------------------------------------------------------- |
| `INSTALL_CUSTODIAN`     | `false`      | Set to `true` to install `c7n` at image build time                   |
| `AWS_ACCESS_KEY_ID`     | —            | AWS access key (enables real mode)                                   |
| `AWS_SECRET_ACCESS_KEY` | —            | AWS secret key (enables real mode)                                   |
| `AWS_DEFAULT_REGION`    | —            | Fallback region for AWS SDK calls                                    |
| `AWS_SESSION_TOKEN`     | —            | Temporary credential session token                                   |
| `AWS_PROFILE`           | —            | Named profile (alternative to key/secret)                            |
| `POLICIES_DIR`          | `/policies`  | Path to Cloud Custodian YAML files                                   |
| `MOCK_DATA_DIR`         | `/mock/runs` | Path to mock JSON data files                                         |
| `PORT`                  | `8080`       | Backend listen port                                                  |
| `DATABASE_URL`          | —            | Postgres connection string                                           |
| `REDIS_HOST`            | `localhost`  | Redis hostname (set to `redis` in docker-compose)                    |
| `REDIS_PORT`            | `6379`       | Redis port                                                           |
| `STALE_SCAN_TIMEOUT_MS` | `300000`     | Ms before a RUNNING scan is declared stale and marked FAILED (5 min) |

---

## Local Development (without Docker)

### Prerequisites

- Node.js 20+
- PostgreSQL 15+
- Redis 7+
- Python 3.10+ + `pip install c7n` (real mode only)

### Backend

```bash
cd backend
npm install
cp .env.example .env        # edit DATABASE_URL if needed
npx prisma db push
npm run start:dev
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local  # VITE_API_BASE_URL=http://localhost:8080
npm run dev
```

---

## Project Structure

```
/
├── policies/            Cloud Custodian YAML policy files
├── mock/runs/           Mock scan output JSON (one file per policy slug)
├── .env                 Local env overrides (gitignored — never commit)
├── docker-compose.yml   Main compose file; reads INSTALL_CUSTODIAN + AWS_* from env
├── docker-compose.override.yml.example  Template for hard-coded override values
├── backend/
│   ├── Dockerfile       ARG INSTALL_CUSTODIAN — conditionally installs c7n
│   ├── prisma/          Schema (Policy, ScanRun, ScanResource)
│   └── src/
│       ├── common/      PrismaModule, SeedService
│       └── modules/
│           ├── capabilities/  GET /api/capabilities
│           ├── policies/      GET /api/policies
│           ├── scans/         POST|GET /api/scans · ScanRunnerService (BullMQ WorkerHost)
│           │                  ScanReconciliationService (@Cron crash recovery)
│           │                  CustodianExecutorService (real mode)
│           │                  ResourceParserService
│           └── overview/      GET /api/overview
└── frontend/
    └── src/
        ├── components/  shadcn/ui + RunScanDialog (mode selector)
        ├── pages/       Overview, Policies, PolicyDetail,
        │                Scans, ScanDetail, ResourceDetail
        ├── lib/         api.ts (axios) + utils.ts
        └── types/       TypeScript interfaces
```
