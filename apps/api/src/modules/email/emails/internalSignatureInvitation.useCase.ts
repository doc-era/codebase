import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { SendEmailUseCase } from '../sendEmail.useCase';
import { SendEmailParams } from '../types';
import { BuildTemplatesUseCase } from '../buildTemplates.useCase';

type EmailData = {
  signerName: string;
  requesterName: string;
  organizationName: string;
  documentName: string;
  message?: string;
  platformLink: string; // Link to /dashboard/${orgId}/documents?...
};

@Injectable()
export class InternalSignatureInvitationEmailUseCase
  implements IUseCase<SendEmailParams<EmailData>, void>
{
  constructor(
    private readonly sendEmailUseCase: SendEmailUseCase,
    private readonly buildTemplatesUseCase: BuildTemplatesUseCase,
  ) {}

  public async execute(params: SendEmailParams<EmailData>): Promise<void> {
    const templates = await this.buildTemplatesUseCase.execute({
      templateName: 'internal-signature-invitation',
      data: params.data,
      locale: params.locale,
    });

    await this.sendEmailUseCase.execute({
      to: params.to,
      subject: params.subject,
      html: templates.html,
      text: templates.text,
    });
  }
}
