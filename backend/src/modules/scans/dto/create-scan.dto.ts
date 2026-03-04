import { IsString, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CloudProvider, ScanMode } from '../../../common/constants';

export class CreateScanDto {
  @ApiProperty({ description: 'Policy UUID to scan against' })
  @IsString()
  policyId: string;

  @ApiProperty({ example: 'us-east-1' })
  @IsString()
  region: string;

  @ApiPropertyOptional({ enum: CloudProvider, default: CloudProvider.AWS })
  @IsOptional()
  @IsIn(Object.values(CloudProvider))
  provider?: CloudProvider = CloudProvider.AWS;

  @ApiPropertyOptional({ example: '123456789012' })
  @IsOptional()
  @IsString()
  accountId?: string;

  @ApiPropertyOptional({ enum: ScanMode, default: ScanMode.MOCK })
  @IsOptional()
  @IsIn(Object.values(ScanMode))
  mode?: ScanMode = ScanMode.MOCK;
}
