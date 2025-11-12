import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum } from 'class-validator';
import { SuggestedDateStatus } from '../../../../../shared/enums/suggested-date-status.enum';

export class ListSuggestedDatesDto {
  @ApiPropertyOptional({
    enum: SuggestedDateStatus,
    description: 'Filtrar por status',
    example: SuggestedDateStatus.PENDING,
  })
  @IsOptional()
  @IsEnum(SuggestedDateStatus, { message: 'Status deve ser um valor válido' })
  status?: SuggestedDateStatus;
}
