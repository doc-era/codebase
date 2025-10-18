import { IsString, IsDateString, MaxLength } from 'class-validator';

export class CreateDocumentDateDto {
  @IsString({ message: 'Label deve ser uma string' })
  @MaxLength(255, { message: 'Label deve ter no máximo 255 caracteres' })
  label!: string;

  @IsDateString({}, { message: 'Data deve ser uma data válida (formato ISO)' })
  date!: string;
}
