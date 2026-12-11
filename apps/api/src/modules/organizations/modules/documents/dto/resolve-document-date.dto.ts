import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveDocumentDateDto {
  @IsBoolean({ message: 'validation.dates.resolvedBoolean' })
  resolved!: boolean;

  @IsOptional()
  @IsString({ message: 'validation.dates.resolutionNotesString' })
  @MaxLength(1000, {
    message: 'validation.dates.resolutionNotesMax',
  })
  resolutionNotes?: string;
}
