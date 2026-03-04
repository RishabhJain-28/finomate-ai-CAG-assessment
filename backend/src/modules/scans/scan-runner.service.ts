import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import * as fs from 'fs';
import * as path from 'path';
import { ScanStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ResourceParserService } from './resource-parser.service';
import { CustodianExecutorService } from './custodian-executor.service';
import { SCAN_QUEUE, ScanMode, ENV, DEFAULTS } from '../../common/constants';

const WORKER_CONCURRENCY = Number(
  process.env[ENV.SCAN_WORKER_CONCURRENCY] ?? DEFAULTS.SCAN_WORKER_CONCURRENCY,
);

@Processor(SCAN_QUEUE, { concurrency: WORKER_CONCURRENCY })
export class ScanRunnerService extends WorkerHost {
  private readonly logger = new Logger(ScanRunnerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly parser: ResourceParserService,
    private readonly custodian: CustodianExecutorService,
  ) {
    super();
  }

  async process(job: Job<{ scanRunId: string }>): Promise<void> {
    await this.executeScan(job.data.scanRunId);
  }

  private async executeScan(scanRunId: string): Promise<void> {
    const scanRun = await this.prisma.scanRun.findUnique({
      where: { id: scanRunId },
      include: { policy: true },
    });

    if (!scanRun) {
      this.logger.error(`ScanRun ${scanRunId} not found, skipping.`);
      return;
    }

    if (!scanRun.policy) {
      await this.failScan(scanRunId, 0, 'Policy not found for this scan run');
      return;
    }

    await this.prisma.scanRun.update({
      where: { id: scanRunId },
      data: { status: ScanStatus.RUNNING },
    });

    const startMs = Date.now();

    try {
      let rawData: any[];

      if (scanRun.mode === ScanMode.REAL) {
        rawData = await this.custodian.execute(scanRun.policy.slug, scanRun.region);
      } else {
        rawData = await this.loadMockData(scanRun.policy.slug);
      }

      const parsed = this.parser.parseResources(rawData, {
        resourceType: scanRun.policy.resourceType,
        region: scanRun.region,
      });

      if (parsed.length > 0) {
        await this.prisma.scanResource.createMany({
          data: parsed.map((r) => ({
            scanRunId,
            resourceId: r.resourceId,
            resourceName: r.resourceName ?? null,
            resourceType: r.resourceType,
            region: r.region,
            tags: r.tags ?? undefined,
            metadata: r.metadata,
          })),
        });
      }

      const durationMs = Date.now() - startMs;

      await this.prisma.scanRun.update({
        where: { id: scanRunId },
        data: {
          status: ScanStatus.SUCCESS,
          finishedAt: new Date(),
          durationMs,
          resourceCount: parsed.length,
        },
      });

      this.logger.log(
        `Scan ${scanRunId} SUCCESS — ${parsed.length} resources flagged in ${durationMs}ms`,
      );
    } catch (err) {
      await this.failScan(
        scanRunId,
        Date.now() - startMs,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  private async loadMockData(slug: string): Promise<any[]> {
    const mockDir =
      process.env[ENV.MOCK_DATA_DIR] || path.join(process.cwd(), '..', 'mock', 'runs');
    const mockFile = path.join(mockDir, `${slug}.json`);

    if (!fs.existsSync(mockFile)) {
      throw new Error(
        `Mock data file not found at "${mockFile}". ` +
          `Create it at mock/runs/${slug}.json to enable mock scans.`,
      );
    }

    const content = await fs.promises.readFile(mockFile, 'utf8');
    return JSON.parse(content);
  }

  private async failScan(scanRunId: string, durationMs: number, message: string): Promise<void> {
    this.logger.error(`Scan ${scanRunId} FAILED: ${message}`);
    await this.prisma.scanRun.update({
      where: { id: scanRunId },
      data: {
        status: ScanStatus.FAILED,
        finishedAt: new Date(),
        durationMs,
        errorMessage: message,
      },
    });
  }
}
