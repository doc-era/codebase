import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';

type Params = {
  fileType: string;
};

export type GetFileFolderUseCaseResponse = string;

@Injectable()
export class GetFileFolderUseCase
  implements IUseCase<Params, GetFileFolderUseCaseResponse>
{
  constructor() {}

  execute({ fileType }: Params): GetFileFolderUseCaseResponse {
    switch (fileType) {
      case 'image':
        return 'images';
      case 'video':
        return 'videos';
      case 'audio':
        return 'audio';
      case 'avatar':
        return 'avatars';
      default:
        return 'uploads';
    }
  }
}
