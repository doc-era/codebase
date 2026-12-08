import { IsString, IsOptional, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCustomerServiceFlowDto {
  @ApiProperty({
    description: 'ID do fluxo de serviço a ser contratado',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  serviceFlowId!: string;

  @ApiPropertyOptional({
    description:
      'Nome personalizado da contratação (padrão: "{customer.name} - {serviceFlow.name}")',
    example: 'João Silva - Processo de Onboarding',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;
}
