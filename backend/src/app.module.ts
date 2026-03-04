import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './common/prisma/prisma.module';
import { SeedService } from './common/seed/seed.service';
import { PoliciesModule } from './modules/policies/policies.module';
import { ScansModule } from './modules/scans/scans.module';
import { OverviewModule } from './modules/overview/overview.module';
import { CapabilitiesModule } from './modules/capabilities/capabilities.module';
import { ENV, DEFAULTS } from './common/constants';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    BullModule.forRoot({
      connection: {
        host: process.env[ENV.REDIS_HOST] ?? DEFAULTS.REDIS_HOST,
        port: Number(process.env[ENV.REDIS_PORT] ?? DEFAULTS.REDIS_PORT),
      },
    }),
    PrismaModule,
    PoliciesModule,
    ScansModule,
    OverviewModule,
    CapabilitiesModule,
  ],
  providers: [SeedService],
})
export class AppModule {}
