import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Locale } from '@doc-era/i18n';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { findActiveSignerByToken } from '../services/active-signer';

type Params = {
  token: string;
  language: Locale;
};

@Injectable()
export class UpdateSignerLanguageByTokenUseCase
  implements IUseCase<Params, void>
{
  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
  ) {}

  public async execute({ token, language }: Params): Promise<void> {
    const signer = await findActiveSignerByToken(this.signerModel, token);

    await signer.update({ language });
  }
}
