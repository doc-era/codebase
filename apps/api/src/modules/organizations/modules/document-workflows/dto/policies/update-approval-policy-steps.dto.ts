import { ApiProperty } from '@nestjs/swagger';
import { IsArray, ArrayMinSize, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PolicyStepDto } from './create-approval-policy.dto';

export class UpdateApprovalPolicyStepsDto {
  @ApiProperty({
    description:
      'Nova lista de etapas da política (substitui todas as etapas existentes)',
    type: [PolicyStepDto],
  })
  @IsArray({ message: 'validation.workflows.stepsArray' })
  @ArrayMinSize(1, { message: 'validation.workflows.stepsMin' })
  @ValidateNested({ each: true })
  @Type(() => PolicyStepDto)
  steps!: PolicyStepDto[];
}
