import { ApiProperty } from '@nestjs/swagger';

export class DeleteProductResponseDto {
  @ApiProperty({ description: 'Whether the deletion was successful' })
  success: boolean;

  @ApiProperty({ description: 'Number of files deleted from storage' })
  deletedFiles: number;
}
