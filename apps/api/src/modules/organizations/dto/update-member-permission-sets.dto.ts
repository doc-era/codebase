import { IsArray, IsUUID, ArrayMinSize } from 'class-validator';

export class UpdateMemberPermissionSetsDto {
  @IsArray()
  @ArrayMinSize(1, {
    message: 'Pelo menos um conjunto de permissões é necessário',
  })
  @IsUUID('4', { each: true, message: 'Cada ID deve ser um UUID válido' })
  permissionSetIds!: string[];
}
