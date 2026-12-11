import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { SendEmailParams } from '../types';
import { SendEmailUseCase } from '../sendEmail.useCase';
import { BuildTemplatesUseCase } from '../buildTemplates.useCase';
import { Injectable } from '@nestjs/common';

type EmailData = {
  firstName: string;
  resetLink: string;
};

@Injectable()
export class ResetPasswordEmailUseCase
  implements IUseCase<SendEmailParams<EmailData>, void>
{
  constructor(
    private readonly sendEmailUseCase: SendEmailUseCase,
    private readonly buildTemplatesUseCase: BuildTemplatesUseCase,
  ) {}

  public async execute(params: SendEmailParams<EmailData>): Promise<void> {
    const templates = await this.buildTemplatesUseCase.execute({
      templateName: 'password-reset',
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
