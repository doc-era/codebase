import { IsString, IsDateString, MaxLength, IsOptional } from 'class-validator';

export class UpdateDocumentDateDto {
  @IsOptional()
  @IsString({ message: 'validation.documents.dateLabelString' })
  @MaxLength(255, { message: 'validation.documents.dateLabelMax' })
  label?: string;

  @IsOptional()
  @IsDateString({}, { message: 'validation.documents.dateIso' })
  date?: string;
}
