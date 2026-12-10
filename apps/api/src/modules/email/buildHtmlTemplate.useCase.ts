import { Injectable, Logger } from '@nestjs/common';
import { IUseCase } from '../../shared/useCases/use_case.interface';
import * as path from 'path';
import { defaultLocale, Locale } from '@doc-era/i18n';
import { I18nService } from '../../shared/i18n/i18n.service';
import { compiledTemplate } from './template-cache';

type Params = {
  templateName: string;
  data: Record<string, any>;
  locale?: Locale;
};

type Response = string;

@Injectable()
export class BuildHtmlTemplateUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(BuildHtmlTemplateUseCase.name);

  constructor(private readonly i18n: I18nService) {}

  public async execute(params: Params): Promise<Response> {
    const { templateName, data, locale = defaultLocale } = params;

    const templatesBasePath = path.join(__dirname, 'templates');

    try {
      const baseTemplate = await compiledTemplate(
        path.join(templatesBasePath, 'base.hbs'),
      );
      const template = await compiledTemplate(
        path.join(templatesBasePath, templateName, 'html.hbs'),
      );

      // Reserved keys go after the spread so callers can't override them
      const reserved = { __locale: locale, __i18n: this.i18n };
      const html = baseTemplate({
        subject: templateName,
        year: String(new Date().getFullYear()),
        content: template({ ...data, ...reserved }),
        ...reserved,
      });

      return html;
    } catch (error) {
      this.logger.error('Failed to build HTML template:', error);
      throw new Error('Failed to build HTML template');
    }
  }
}
