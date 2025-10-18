import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveDocumentDateDto {
  @IsBoolean({ message: 'Resolved deve ser um boolean' })
  resolved!: boolean;

  @IsOptional()
  @IsString({ message: 'Notas de resolução devem ser uma string' })
  @MaxLength(1000, {
    message: 'Notas de resolução devem ter no máximo 1000 caracteres',
  })
  resolutionNotes?: string;
}
