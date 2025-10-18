import { IsString, IsDateString, MaxLength, IsOptional } from 'class-validator';

export class UpdateDocumentDateDto {
  @IsOptional()
  @IsString({ message: 'Label deve ser uma string' })
  @MaxLength(255, { message: 'Label deve ter no máximo 255 caracteres' })
  label?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Data deve ser uma data válida (formato ISO)' })
  date?: string;
}
