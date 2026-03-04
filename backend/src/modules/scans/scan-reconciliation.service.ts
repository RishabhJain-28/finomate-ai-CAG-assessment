import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { PrismaService } from "../../common/prisma/prisma.service";

@Injectable()
export class ScanReconciliationService {
  private readonly logger = new Logger(ScanReconciliationService.name);
  private readonly staleMs = Number(
    process.env.STALE_SCAN_TIMEOUT_MS ?? 300_000,
  );

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue("scan-runs") private readonly scanQueue: Queue,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcile(): Promise<void> {
    this.logger.log("Running scan reconciliation...");
    await Promise.all([this.reEnqueueStuckQueued(), this.failStaleRunning()]);
  }

  private async reEnqueueStuckQueued(): Promise<void> {
    const stuck = await this.prisma.scanRun.findMany({
      where: { status: "QUEUED" },
      select: { id: true },
    });

    if (stuck.length === 0) return;

    for (const { id } of stuck) {
      await this.scanQueue.add(
        "execute",
        { scanRunId: id },
        {
          jobId: id,
          attempts: 1,
          removeOnComplete: 50,
          removeOnFail: 50,
        },
      );
      this.logger.log(`Re-enqueued stuck QUEUED scan: ${id}`);
    }
  }

  private async failStaleRunning(): Promise<void> {
    const staleThreshold = new Date(Date.now() - this.staleMs);

    const result = await this.prisma.scanRun.updateMany({
      where: {
        status: "RUNNING",
        startedAt: { lt: staleThreshold },
      },
      data: {
        status: "FAILED",
        finishedAt: new Date(),
        errorMessage: `Scan stale: process likely crashed (no update in ${this.staleMs}ms)`,
      },
    });

    if (result.count > 0) {
      this.logger.warn(
        `Marked ${result.count} stale RUNNING scan(s) as FAILED`,
      );
    }
  }
}
