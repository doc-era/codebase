import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';

type Params = {
  url: string;
};

export type ExtractKeyFromUrlUseCaseResponse = string;

@Injectable()
export class ExtractKeyFromUrlUseCase
  implements IUseCase<Params, ExtractKeyFromUrlUseCaseResponse>
{
  constructor() {}

  async execute({ url }: Params): Promise<ExtractKeyFromUrlUseCaseResponse> {
    const urlParts = url.split('/');
    const keyStartIndex = url.includes('cloudfront.net') ? 3 : 4;
    return urlParts.slice(keyStartIndex).join('/');
  }
}
