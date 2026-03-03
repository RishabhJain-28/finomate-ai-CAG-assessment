import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CapabilitiesService } from './capabilities.service';

@ApiTags('Capabilities')
@Controller('capabilities')
export class CapabilitiesController {
  constructor(private readonly service: CapabilitiesService) {}

  @Get()
  @ApiOperation({ summary: 'Get runtime capabilities (mock/real mode availability)' })
  get() {
    return this.service.getCapabilities();
  }
}
