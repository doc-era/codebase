import { ConfigService } from '@nestjs/config';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { Injectable } from '@nestjs/common';

type Params = {
  key: string;
};

export type GetFilePublicUrlUseCaseResponse = string;

@Injectable()
export class GetFilePublicUrlUseCase
  implements IUseCase<Params, GetFilePublicUrlUseCaseResponse>
{
  constructor(private configService: ConfigService) {}

  execute({ key }: Params): GetFilePublicUrlUseCaseResponse {
    const cloudFrontDomain = this.configService.getOrThrow<string>(
      'aws.cloudFrontDomain',
    );
    const env = this.configService.get<string>('env', 'development');
    const bucketName =
      this.configService.getOrThrow<string>('aws.s3BucketName');
    const region = this.configService.getOrThrow<string>('aws.region');

    if (cloudFrontDomain) {
      const protocol = env === 'development' ? 'http' : 'https';
      return `${protocol}://${cloudFrontDomain}/${key}`;
    }

    return `https://${bucketName}.s3.${region}.amazonaws.com/${key}`;
  }
}
