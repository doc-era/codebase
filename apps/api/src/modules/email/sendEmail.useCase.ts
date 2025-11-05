import { Inject, Injectable, Logger } from '@nestjs/common';
import { IUseCase } from '../../shared/useCases/use_case.interface';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { ConfigService } from '@nestjs/config';
import { MailerService } from '@nestjs-modules/mailer';

type Params = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

type Response = {
  message: string;
};

@Injectable()
export class SendEmailUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(SendEmailUseCase.name);

  constructor(
    @Inject('SES_CLIENT') private readonly sesClient: SESClient,
    private readonly configService: ConfigService,
    private readonly mailerService: MailerService,
  ) {}

  public async execute({ subject, text, html, to }: Params): Promise<Response> {
    if (this.configService.get<string>('NODE_ENV') === 'test') {
      this.logger.log(`Email sent to ${to} with subject ${subject}`);
      this.logger.log(`Text: ${text}`);
      this.logger.log(`HTML: ${html}`);
      return { message: 'Email sent successfully' };
    }

    if (this.configService.get<string>('NODE_ENV') === 'development') {
      await this.mailerService.sendMail({
        to,
        from: this.configService.getOrThrow<string>('FROM_EMAIL'),
        subject,
        text,
        html,
      });
      return { message: 'Email sent successfully' };
    }

    const command = new SendEmailCommand({
      Source: this.configService.getOrThrow<string>('FROM_EMAIL'),
      Destination: {
        ToAddresses: [to],
      },
      Message: {
        Subject: {
          Data: subject,
          Charset: 'UTF-8',
        },
        Body: {
          Html: {
            Data: html,
            Charset: 'UTF-8',
          },
          Text: {
            Data: text,
            Charset: 'UTF-8',
          },
        },
      },
    });

    await this.sesClient.send(command);

    return { message: 'Email sent successfully' };
  }
}
