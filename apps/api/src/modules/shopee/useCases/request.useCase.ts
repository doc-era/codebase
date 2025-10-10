import { HttpService } from '@nestjs/axios';
import { Injectable, PreconditionFailedException } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import * as crypto from 'crypto';
import { firstValueFrom } from 'rxjs';
import ShopeeCredential from '../../../database/models/shopee-credential.model';
import { InjectModel } from '@nestjs/sequelize';

type Params = {
  userId: string;
  query: string;
};

type Response<T> = {
  data: T;
  status: number;
  errors: any;
};

@Injectable()
export class RequestUseCase<T> implements IUseCase<Params, Response<T>> {
  private readonly baseUrl = 'https://open-api.affiliate.shopee.com.br/graphql';

  constructor(
    private readonly httpService: HttpService,
    @InjectModel(ShopeeCredential)
    private readonly shopeeCredentialModel: typeof ShopeeCredential,
  ) {}

  public async execute({ query, userId }: Params): Promise<Response<T>> {
    const credential = await this.shopeeCredentialModel.findOne({
      where: { userId },
    });
    if (!credential) {
      throw new PreconditionFailedException(
        'Credenciais do Shopee não encontradas',
      );
    }

    const trimmedQuery = query.replace(/\s+/g, ' ').trim();
    const timestamp = Math.floor(Date.now() / 1000);
    const payload = JSON.stringify({ query: trimmedQuery });
    const sign = this.generateSignature(
      timestamp,
      payload,
      credential.appId,
      credential.appSecret,
    );

    const headers = this.buildHeaders(timestamp, sign, credential.appId);
    const url = `${this.baseUrl}`;

    const response = await firstValueFrom(
      this.httpService.post(url, { query: trimmedQuery }, { headers }),
    );

    return {
      data: response.data.data,
      status: response.status,
      errors: response.data.errors,
    };
  }

  private generateSignature(
    timestamp: number,
    payload: string,
    appId: string,
    appSecret: string,
  ): string {
    // Build the base string for signature: appID + timestamp + payload + secret
    const baseString = `${appId}${timestamp}${payload}${appSecret}`;

    // Generate SHA-256 signature (not HMAC, just SHA-256)
    const signature = crypto
      .createHash('sha256')
      .update(baseString)
      .digest('hex');

    return signature;
  }

  private buildHeaders(
    timestamp: number,
    sign: string,
    appId: string,
  ): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `SHA256 Credential=${appId},Timestamp=${timestamp},Signature=${sign}`,
      language: 'pt-BR',
    };
  }
}
