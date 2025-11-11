import { Injectable, Logger } from '@nestjs/common';
import { IUseCase } from '../../shared/useCases/use_case.interface';
import { BuildHtmlTemplateUseCase } from './buildHtmlTemplate.useCase';
import { BuildTextTemplateUseCase } from './buildTextTemplate.useCase';

type Params = {
  templateName: string;
  data: Record<string, any>;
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
    const { templateName, data } = params;

    try {
      const html = await this.buildHtmlTemplateUseCase.execute({
        templateName,
        data,
      });

      const text = await this.buildTextTemplateUseCase.execute({
        templateName,
        data,
      });

      return { html, text };
    } catch (error) {
      console.error(error);
      this.logger.error('Failed to build templates:', error);
      throw new Error('Failed to build templates');
    }
  }
}
