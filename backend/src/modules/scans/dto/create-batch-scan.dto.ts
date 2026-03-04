import { IsString, IsOptional, IsIn, IsBoolean, IsArray, ArrayMinSize } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CloudProvider, ScanMode } from '../../../common/constants';

export class CreateBatchScanDto {
  @ApiPropertyOptional({
    type: [String],
    description: 'Policy IDs to run. Ignored when runAll is true.',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  policyIds?: string[];

  @ApiPropertyOptional({ default: false, description: 'Run all active policies' })
  @IsOptional()
  @IsBoolean()
  runAll?: boolean = false;

  @ApiProperty({ example: 'us-east-1' })
  @IsString()
  region: string;

  @ApiPropertyOptional({ enum: CloudProvider, default: CloudProvider.AWS })
  @IsOptional()
  @IsIn(Object.values(CloudProvider))
  provider?: CloudProvider = CloudProvider.AWS;

  @ApiPropertyOptional({ enum: ScanMode, default: ScanMode.MOCK })
  @IsOptional()
  @IsIn(Object.values(ScanMode))
  mode?: ScanMode = ScanMode.MOCK;
}
