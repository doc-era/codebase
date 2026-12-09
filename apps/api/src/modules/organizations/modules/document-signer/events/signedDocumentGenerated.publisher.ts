import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type SignedDocumentGeneratedPublisherParams = {
  signatureRequestId: string;
  signedDocumentVersionId: string;
  organizationId: string;
  documentId: string;
  documentName: string;
  signers: Array<{
    id: string;
    email: string;
    name: string;
    isExternal: boolean;
  }>;
};

type Response = void;

@Injectable()
export class SignedDocumentGeneratedPublisher
  implements IUseCase<SignedDocumentGeneratedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<SignedDocumentGeneratedPublisherParams>,
  ) {}

  public async execute(
    params: SignedDocumentGeneratedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: SIGNATURE_EXCHANGE,
        routingKey: 'signed-document.generated',
        message: params,
      },
      transaction,
    );
  }
}
