import { Injectable, Logger } from '@nestjs/common';
import { IUseCase } from '../../shared/useCases/use_case.interface';
import { Locale } from '@doc-era/i18n';
import { BuildHtmlTemplateUseCase } from './buildHtmlTemplate.useCase';
import { BuildTextTemplateUseCase } from './buildTextTemplate.useCase';

type Params = {
  templateName: string;
  data: Record<string, any>;
  /** Recipient's language; defaults to pt-BR. */
  locale?: Locale;
};

type Response = {
  html: string;
  text: string;
};

@Injectable()
export class BuildTemplatesUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(BuildTemplatesUseCase.name);

  constructor(
    private readonly buildHtmlTemplateUseCase: BuildHtmlTemplateUseCase,
    private readonly buildTextTemplateUseCase: BuildTextTemplateUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { templateName, data, locale } = params;

    try {
      const html = await this.buildHtmlTemplateUseCase.execute({
        templateName,
        data,
        locale,
      });

      const text = await this.buildTextTemplateUseCase.execute({
        templateName,
        data,
        locale,
      });

      return { html, text };
    } catch (error) {
      console.error(error);
      this.logger.error('Failed to build templates:', error);
      throw new Error('Failed to build templates');
    }
  }
}
