import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './common/prisma/prisma.module';
import { SeedService } from './common/seed/seed.service';
import { PoliciesModule } from './modules/policies/policies.module';
import { ScansModule } from './modules/scans/scans.module';
import { OverviewModule } from './modules/overview/overview.module';
import { CapabilitiesModule } from './modules/capabilities/capabilities.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number(process.env.REDIS_PORT ?? 6379),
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
