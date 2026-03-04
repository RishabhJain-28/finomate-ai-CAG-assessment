import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ScanStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateScanDto } from './dto/create-scan.dto';
import { CreateBatchScanDto } from './dto/create-batch-scan.dto';
import { ScanQueryDto, PaginationDto } from './dto/scan-query.dto';
import {
  SCAN_QUEUE,
  SCAN_JOB_NAME,
  BULLMQ_JOB_DEFAULTS,
  CloudProvider,
  ScanMode,
  RunScope,
} from '../../common/constants';

@Injectable()
export class ScansService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(SCAN_QUEUE) private readonly scanQueue: Queue,
  ) {}

  async create(dto: CreateScanDto): Promise<{ scanRunId: string }> {
    const policy = await this.prisma.policy.findUnique({
      where: { id: dto.policyId },
    });

    if (!policy) {
      throw new NotFoundException(`Policy "${dto.policyId}" not found`);
    }

    const scanRun = await this.prisma.scanRun.create({
      data: {
        policyId: dto.policyId,
        runScope: RunScope.SINGLE,
        provider: dto.provider ?? CloudProvider.AWS,
        region: dto.region,
        mode: dto.mode ?? ScanMode.MOCK,
        accountId: dto.accountId ?? null,
        status: ScanStatus.QUEUED,
      },
    });

    await this.scanQueue.add(
      SCAN_JOB_NAME,
      { scanRunId: scanRun.id },
      {
        jobId: scanRun.id,
        ...BULLMQ_JOB_DEFAULTS,
      },
    );

    return { scanRunId: scanRun.id };
  }

  async createBatch(dto: CreateBatchScanDto): Promise<{ scanRunIds: string[]; count: number }> {
    let policyIds: string[];

    if (dto.runAll) {
      const policies = await this.prisma.policy.findMany({
        where: { isActive: true },
        select: { id: true },
      });
      policyIds = policies.map((p) => p.id);
    } else {
      policyIds = dto.policyIds ?? [];
    }

    if (policyIds.length === 0) {
      throw new BadRequestException(
        'No policies to scan. Provide policyIds or set runAll=true with at least one active policy.',
      );
    }

    const results = await Promise.all(
      policyIds.map((policyId) =>
        this.create({
          policyId,
          region: dto.region,
          provider: dto.provider,
          mode: dto.mode,
        }),
      ),
    );

    const scanRunIds = results.map((r) => r.scanRunId);
    return { scanRunIds, count: scanRunIds.length };
  }

  async findAll(query: ScanQueryDto) {
    const where: any = {};

    if (query.policyId) where.policyId = query.policyId;
    if (query.status) where.status = query.status;
    if (query.from || query.to) {
      where.startedAt = {};
      if (query.from) where.startedAt.gte = new Date(query.from);
      if (query.to) where.startedAt.lte = new Date(query.to);
    }

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const [items, total] = await Promise.all([
      this.prisma.scanRun.findMany({
        where,
        include: {
          policy: { select: { id: true, name: true, slug: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.scanRun.count({ where }),
    ]);

    return {
      data: items,
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async findOne(id: string) {
    const scanRun = await this.prisma.scanRun.findUnique({
      where: { id },
      include: {
        policy: {
          select: {
            id: true,
            name: true,
            slug: true,
            resourceType: true,
            provider: true,
          },
        },
      },
    });

    if (!scanRun) throw new NotFoundException(`ScanRun "${id}" not found`);

    return { data: scanRun };
  }

  async findResources(scanRunId: string, query: PaginationDto) {
    const exists = await this.prisma.scanRun.findUnique({
      where: { id: scanRunId },
      select: { id: true },
    });

    if (!exists) throw new NotFoundException(`ScanRun "${scanRunId}" not found`);

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const [items, total] = await Promise.all([
      this.prisma.scanResource.findMany({
        where: { scanRunId },
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
      }),
      this.prisma.scanResource.count({ where: { scanRunId } }),
    ]);

    return {
      data: items,
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async findResource(scanRunId: string, resourceId: string) {
    const resource = await this.prisma.scanResource.findFirst({
      where: { scanRunId, id: resourceId },
      include: {
        scanRun: {
          include: {
            policy: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });

    if (!resource) throw new NotFoundException(`Resource "${resourceId}" not found`);

    return { data: resource };
  }
}
