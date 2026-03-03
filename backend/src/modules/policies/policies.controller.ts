import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PoliciesService } from './policies.service';
import { PolicyQueryDto } from './dto/policy.dto';

@ApiTags('Policies')
@Controller('policies')
export class PoliciesController {
  constructor(private readonly policiesService: PoliciesService) {}

  @Get()
  @ApiOperation({ summary: 'List all policies' })
  findAll(@Query() query: PolicyQueryDto) {
    return this.policiesService.findAll(query.page, query.pageSize);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get policy detail (includes YAML and recent scan runs)' })
  findOne(@Param('id') id: string) {
    return this.policiesService.findOne(id);
  }
}
