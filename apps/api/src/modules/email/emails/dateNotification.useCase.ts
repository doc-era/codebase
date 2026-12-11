import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { SendEmailUseCase } from '../sendEmail.useCase';
import { SendEmailParams } from '../types';
import { BuildTemplatesUseCase } from '../buildTemplates.useCase';

type EmailData = {
  userName: string;
  documentName: string;
  dateLabel: string;
  formattedDate: string;
  notificationText: string;
  documentLink: string;
};

@Injectable()
export class DateNotificationEmailUseCase
  implements IUseCase<SendEmailParams<EmailData>, void>
{
  constructor(
    private readonly sendEmailUseCase: SendEmailUseCase,
    private readonly buildTemplatesUseCase: BuildTemplatesUseCase,
  ) {}

  public async execute(params: SendEmailParams<EmailData>): Promise<void> {
    const templates = await this.buildTemplatesUseCase.execute({
      templateName: 'date-notification',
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
