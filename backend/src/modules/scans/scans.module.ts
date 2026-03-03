import { Module } from '@nestjs/common';
import { ScansController } from './scans.controller';
import { ScansService } from './scans.service';
import { ScanRunnerService } from './scan-runner.service';
import { ResourceParserService } from './resource-parser.service';
import { CustodianExecutorService } from './custodian-executor.service';

@Module({
  controllers: [ScansController],
  providers: [ScansService, ScanRunnerService, ResourceParserService, CustodianExecutorService],
})
export class ScansModule {}
