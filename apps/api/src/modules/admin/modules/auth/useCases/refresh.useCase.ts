import { Injectable } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  adminId: string;
  email: string;
};

type Response = {
  accessToken: string;
};

@Injectable()
export class RefreshUseCase implements IUseCase<Params, Response> {
  public async execute(params: Params): Promise<Response> {
    const { adminId, email } = params;

    // Generate new JWT token with extended expiry
    const payload = {
      sub: adminId,
      email: email,
      type: 'admin',
      iat: Math.floor(Date.now() / 1000),
    };

    const accessToken = jwt.sign(
      payload,
      process.env.JWT_PRIVATE_KEY || 'secret',
      {
        expiresIn: '24h',
      },
    );

    return {
      accessToken,
    };
  }
}
