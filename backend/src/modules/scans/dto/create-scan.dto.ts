import { IsString, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateScanDto {
  @ApiProperty({ description: 'Policy UUID to scan against' })
  @IsString()
  policyId: string;

  @ApiProperty({ example: 'us-east-1' })
  @IsString()
  region: string;

  @ApiPropertyOptional({ example: 'aws', default: 'aws' })
  @IsOptional()
  @IsString()
  provider?: string = 'aws';

  @ApiPropertyOptional({ example: '123456789012' })
  @IsOptional()
  @IsString()
  accountId?: string;

  @ApiPropertyOptional({ enum: ['mock', 'real'], default: 'mock' })
  @IsOptional()
  @IsIn(['mock', 'real'])
  mode?: string = 'mock';
}
