import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ScansController } from './scans.controller';
import { ScansService } from './scans.service';
import { ScanRunnerService } from './scan-runner.service';
import { ScanReconciliationService } from './scan-reconciliation.service';
import { ResourceParserService } from './resource-parser.service';
import { CustodianExecutorService } from './custodian-executor.service';
import { SCAN_QUEUE } from '../../common/constants';

@Module({
  imports: [BullModule.registerQueue({ name: SCAN_QUEUE })],
  controllers: [ScansController],
  providers: [
    ScansService,
    ScanRunnerService,
    ScanReconciliationService,
    ResourceParserService,
    CustodianExecutorService,
  ],
})
export class ScansModule {}
