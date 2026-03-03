import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class PoliciesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(page = 1, pageSize = 50) {
    const skip = (page - 1) * pageSize;

    const [items, total] = await Promise.all([
      this.prisma.policy.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          provider: true,
          resourceType: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { scanRuns: true } },
        },
      }),
      this.prisma.policy.count(),
    ]);

    return {
      data: items.map((p) => ({ ...p, hasYaml: true })),
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async findOne(id: string) {
    const policy = await this.prisma.policy.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: {
        scanRuns: {
          orderBy: { startedAt: 'desc' },
          take: 20,
          select: {
            id: true,
            region: true,
            status: true,
            startedAt: true,
            finishedAt: true,
            durationMs: true,
            resourceCount: true,
            errorMessage: true,
          },
        },
      },
    });

    if (!policy) {
      throw new NotFoundException(`Policy "${id}" not found`);
    }

    return { data: policy };
  }
}
