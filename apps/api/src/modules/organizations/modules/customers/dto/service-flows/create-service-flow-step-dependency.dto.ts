import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateServiceFlowStepDependencyDto {
  @ApiProperty({
    description: 'ID do passo predecessor (do qual este passo depende)',
    example: 'uuid',
  })
  @IsUUID('4')
  dependsOnStepId!: string;
}

