import { IsOptional, IsEnum, IsString, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';

export class UpdateSubscriptionDto {
  @ApiPropertyOptional({
    description: 'Status da assinatura',
    enum: SubscriptionStatus,
    example: SubscriptionStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;

  @ApiPropertyOptional({
    description: 'Provedor de pagamento',
    enum: PaymentProvider,
    example: PaymentProvider.PAGARME,
  })
  @IsOptional()
  @IsEnum(PaymentProvider)
  paymentProvider?: PaymentProvider;

  @ApiPropertyOptional({
    description: 'ID da assinatura no provedor',
    example: 'sub_xyz123',
  })
  @IsOptional()
  @IsString()
  providerSubscriptionId?: string;

  @ApiPropertyOptional({
    description: 'Data de término do trial',
    example: '2025-11-18T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  trialEndsAt?: string;

  @ApiPropertyOptional({
    description: 'Data de fim do período atual',
    example: '2025-11-18T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  currentPeriodEnd?: string;

  @ApiPropertyOptional({
    description: 'Data de cancelamento',
    example: '2025-11-18T00:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  canceledAt?: string;
}
