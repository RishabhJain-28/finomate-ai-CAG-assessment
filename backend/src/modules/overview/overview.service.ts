import { Injectable } from '@nestjs/common';
import { ScanStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class OverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [
      totalEvaluations,
      totalFlaggedResources,
      breakdownByPolicy,
      breakdownByResourceType,
      evaluationsOverTime,
    ] = await Promise.all([
      this.prisma.scanRun.count(),
      this.prisma.scanResource.count(),
      this.getBreakdownByPolicy(),
      this.getBreakdownByResourceType(),
      this.getEvaluationsOverTime(),
    ]);

    return {
      data: {
        totalEvaluations,
        totalFlaggedResources,
        breakdownByPolicy,
        breakdownByResourceType,
        evaluationsOverTime,
      },
    };
  }

  private async getBreakdownByPolicy(): Promise<
    { policyId: string; name: string; count: number }[]
  > {
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT
        p.id          AS "policyId",
        p.name        AS name,
        COUNT(sr.id)::int AS count
      FROM "Policy" p
      LEFT JOIN "ScanRun" s  ON s."policyId" = p.id
      LEFT JOIN "ScanResource" sr ON sr."scanRunId" = s.id
      GROUP BY p.id, p.name
      ORDER BY count DESC
    `;
    return rows.map((r) => ({ policyId: r.policyId, name: r.name, count: Number(r.count) }));
  }

  private async getBreakdownByResourceType(): Promise<{ resourceType: string; count: number }[]> {
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT "resourceType", COUNT(*)::int AS count
      FROM "ScanResource"
      GROUP BY "resourceType"
      ORDER BY count DESC
    `;
    return rows.map((r) => ({ resourceType: r.resourceType, count: Number(r.count) }));
  }

  private async getEvaluationsOverTime(): Promise<{ date: string; count: number }[]> {
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT
        DATE_TRUNC('day', "createdAt") AS date,
        COUNT(*)::int                  AS count
      FROM "ScanRun"
      WHERE status::text = ${ScanStatus.SUCCESS}
      GROUP BY DATE_TRUNC('day', "createdAt")
      ORDER BY date ASC
    `;
    return rows.map((r) => ({
      date: r.date instanceof Date ? r.date.toISOString() : String(r.date),
      count: Number(r.count),
    }));
  }
}
