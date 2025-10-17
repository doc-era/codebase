import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { IUseCase } from './use_case.interface';

type Params = {
  length?: number; // in bytes, default 32
};

type Response = {
  token: string;
};

@Injectable()
export class GenerateRandomTokenUseCase implements IUseCase<Params, Response> {
  public async execute(params: Params = {}): Promise<Response> {
    const { length = 32 } = params;
    const token = randomBytes(length).toString('hex');
    return { token };
  }
}
