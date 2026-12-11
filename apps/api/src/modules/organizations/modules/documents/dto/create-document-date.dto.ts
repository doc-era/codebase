import { IsString, IsDateString, MaxLength } from 'class-validator';

export class CreateDocumentDateDto {
  @IsString({ message: 'validation.documents.dateLabelString' })
  @MaxLength(255, { message: 'validation.documents.dateLabelMax' })
  label!: string;

  @IsDateString({}, { message: 'validation.documents.dateIso' })
  date!: string;
}
