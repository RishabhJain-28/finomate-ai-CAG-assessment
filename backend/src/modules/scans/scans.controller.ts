import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ScansService } from './scans.service';
import { CreateScanDto } from './dto/create-scan.dto';
import { CreateBatchScanDto } from './dto/create-batch-scan.dto';
import { ScanQueryDto, PaginationDto } from './dto/scan-query.dto';

@ApiTags('Scans')
@Controller('scans')
export class ScansController {
  constructor(private readonly scansService: ScansService) {}

  @Post()
  @ApiOperation({ summary: 'Trigger a new scan run (mock mode by default)' })
  create(@Body() dto: CreateScanDto) {
    return this.scansService.create(dto);
  }

  @Post('batch')
  @ApiOperation({ summary: 'Trigger scan runs for multiple (or all active) policies at once' })
  createBatch(@Body() dto: CreateBatchScanDto) {
    return this.scansService.createBatch(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List scan runs with optional filters' })
  findAll(@Query() query: ScanQueryDto) {
    return this.scansService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get scan run detail' })
  findOne(@Param('id') id: string) {
    return this.scansService.findOne(id);
  }

  @Get(':id/resources')
  @ApiOperation({ summary: 'List flagged resources for a scan run' })
  findResources(@Param('id') id: string, @Query() query: PaginationDto) {
    return this.scansService.findResources(id, query);
  }

  @Get(':scanId/resources/:resourceId')
  @ApiOperation({ summary: 'Get a single flagged resource detail' })
  findResource(@Param('scanId') scanId: string, @Param('resourceId') resourceId: string) {
    return this.scansService.findResource(scanId, resourceId);
  }
}
