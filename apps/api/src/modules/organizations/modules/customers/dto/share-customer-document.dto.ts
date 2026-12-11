import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class ShareCustomerDocumentDto {
  @ApiPropertyOptional({
    description:
      'Avisar o cliente por email (se o acesso ao portal estiver ativo)',
  })
  @IsOptional()
  @IsBoolean({ message: 'validation.customers.notifyBoolean' })
  notify?: boolean;
}
