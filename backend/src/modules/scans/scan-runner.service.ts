import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ResourceParserService } from './resource-parser.service';
import { CustodianExecutorService } from './custodian-executor.service';

@Injectable()
export class ScanRunnerService {
  private readonly logger = new Logger(ScanRunnerService.name);
  private readonly queue: string[] = [];
  private processing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly parser: ResourceParserService,
    private readonly custodian: CustodianExecutorService,
  ) {}

  enqueue(scanRunId: string): void {
    this.queue.push(scanRunId);
    if (!this.processing) {
      setImmediate(() => this.processNext());
    }
  }

  private async processNext(): Promise<void> {
    if (this.queue.length === 0) {
      this.processing = false;
      return;
    }
    this.processing = true;
    const scanRunId = this.queue.shift()!;

    try {
      await this.executeScan(scanRunId);
    } catch (err) {
      this.logger.error(`Unhandled error in scan ${scanRunId}: ${err.message}`);
    }

    setImmediate(() => this.processNext());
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

    // Mark RUNNING
    await this.prisma.scanRun.update({
      where: { id: scanRunId },
      data: { status: 'RUNNING' },
    });

    const startMs = Date.now();

    try {
      let rawData: any[];

      if (scanRun.mode === 'real') {
        rawData = await this.custodian.execute(scanRun.policy.slug, scanRun.region);
      } else {
        rawData = this.loadMockData(scanRun.policy.slug);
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
          status: 'SUCCESS',
          finishedAt: new Date(),
          durationMs,
          resourceCount: parsed.length,
        },
      });

      this.logger.log(
        `Scan ${scanRunId} SUCCESS — ${parsed.length} resources flagged in ${durationMs}ms`,
      );
    } catch (err) {
      await this.failScan(scanRunId, Date.now() - startMs, err.message);
    }
  }

  private loadMockData(slug: string): any[] {
    const mockDir =
      process.env.MOCK_DATA_DIR ||
      path.join(process.cwd(), '..', 'mock', 'runs');
    const mockFile = path.join(mockDir, `${slug}.json`);

    if (!fs.existsSync(mockFile)) {
      throw new Error(
        `Mock data file not found at "${mockFile}". ` +
          `Create it at mock/runs/${slug}.json to enable mock scans.`,
      );
    }

    return JSON.parse(fs.readFileSync(mockFile, 'utf8'));
  }

  private async failScan(
    scanRunId: string,
    durationMs: number,
    message: string,
  ): Promise<void> {
    this.logger.error(`Scan ${scanRunId} FAILED: ${message}`);
    await this.prisma.scanRun.update({
      where: { id: scanRunId },
      data: {
        status: 'FAILED',
        finishedAt: new Date(),
        durationMs,
        errorMessage: message,
      },
    });
  }
}
