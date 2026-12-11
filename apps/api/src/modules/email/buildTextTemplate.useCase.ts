import { Injectable } from '@nestjs/common';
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
export class BuildTextTemplateUseCase implements IUseCase<Params, Response> {
  constructor(private readonly i18n: I18nService) {}

  public async execute(params: Params): Promise<Response> {
    const { templateName, data, locale = defaultLocale } = params;

    const templatesBasePath = path.join(__dirname, 'templates');

    const template = await compiledTemplate(
      path.join(templatesBasePath, templateName, 'text.txt'),
    );

    return template({
      year: String(new Date().getFullYear()),
      ...data,
      __locale: locale,
      __i18n: this.i18n,
    });
  }
}
