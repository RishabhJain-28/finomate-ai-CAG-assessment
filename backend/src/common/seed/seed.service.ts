import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { PrismaService } from '../prisma/prisma.service';
import { ENV, CloudProvider } from '../constants';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    await this.seedPolicies();
  }

  private getPoliciesDir(): string {
    return process.env[ENV.POLICIES_DIR] || path.join(process.cwd(), '..', 'policies');
  }

  private async seedPolicies() {
    const policiesDir = this.getPoliciesDir();

    if (!fs.existsSync(policiesDir)) {
      this.logger.warn(`Policies directory not found at "${policiesDir}". Skipping seed.`);
      return;
    }

    const files = fs
      .readdirSync(policiesDir)
      .filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));

    if (files.length === 0) {
      this.logger.warn('No YAML policy files found. Skipping seed.');
      return;
    }

    for (const file of files) {
      const slug = path.basename(file, path.extname(file));
      const fullPath = path.join(policiesDir, file);
      const content = fs.readFileSync(fullPath, 'utf8');

      let parsed: any;
      try {
        parsed = yaml.load(content);
      } catch (err) {
        this.logger.error(`Failed to parse YAML "${file}": ${err.message}`);
        continue;
      }

      const policyDef = parsed?.policies?.[0];
      if (!policyDef) {
        this.logger.warn(`No policy definition found in "${file}". Skipping.`);
        continue;
      }

      const resourceType = (policyDef.resource || 'unknown')
        .replace(/^aws\./, '') // normalize "aws.eip" -> "eip"
        .replace(/^gcp\./, '')
        .replace(/^azure\./, '');

      try {
        await this.prisma.policy.upsert({
          where: { slug },
          create: {
            slug,
            name: policyDef.name || slug,
            description: policyDef.description?.trim() || null,
            provider: CloudProvider.AWS,
            resourceType,
            yamlContent: content,
            isActive: true,
          },
          update: {
            name: policyDef.name || slug,
            description: policyDef.description?.trim() || null,
            resourceType,
            yamlContent: content,
          },
        });

        this.logger.log(`Seeded policy: ${slug}`);
      } catch (err) {
        this.logger.error(`Failed to seed policy "${slug}": ${err.message}`);
      }
    }

    this.logger.log(`Policy seeding complete (${files.length} files processed).`);
  }
}
