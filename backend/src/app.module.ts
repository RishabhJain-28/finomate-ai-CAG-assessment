import { Module } from '@nestjs/common';
import { PrismaModule } from './common/prisma/prisma.module';
import { SeedService } from './common/seed/seed.service';
import { PoliciesModule } from './modules/policies/policies.module';
import { ScansModule } from './modules/scans/scans.module';
import { OverviewModule } from './modules/overview/overview.module';
import { CapabilitiesModule } from './modules/capabilities/capabilities.module';

@Module({
  imports: [PrismaModule, PoliciesModule, ScansModule, OverviewModule, CapabilitiesModule],
  providers: [SeedService],
})
export class AppModule {}
