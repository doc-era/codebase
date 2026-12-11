import { Injectable } from '@nestjs/common';

import { SendEmailUseCase } from '../sendEmail.useCase';
import { SendEmailParams } from '../types';
import { BuildTemplatesUseCase } from '../buildTemplates.useCase';
import { IUseCase } from '../../../shared/useCases/use_case.interface';

type EmailData = {
  signerName: string;
  requesterName: string;
  organizationName: string;
  documentName: string;
  message?: string;
  signLink: string;
};

@Injectable()
export class SignatureReminderEmailUseCase
  implements IUseCase<SendEmailParams<EmailData>, void>
{
  constructor(
    private readonly sendEmailUseCase: SendEmailUseCase,
    private readonly buildTemplatesUseCase: BuildTemplatesUseCase,
  ) {}

  public async execute(params: SendEmailParams<EmailData>): Promise<void> {
    const templates = await this.buildTemplatesUseCase.execute({
      templateName: 'signature-reminder',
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
