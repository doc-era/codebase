import { Injectable, Logger } from '@nestjs/common';
import { IUseCase } from '../../shared/useCases/use_case.interface';
import * as path from 'path';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';

type Params = {
  templateName: string;
  data: Record<string, any>;
};

type Response = string;

@Injectable()
export class BuildHtmlTemplateUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(BuildHtmlTemplateUseCase.name);

  constructor() {}

  public async execute(params: Params): Promise<Response> {
    const { templateName, data } = params;

    const templatesBasePath = path.join(__dirname, 'templates');

    try {
      const baseTemplatePath = path.join(templatesBasePath, 'base.hbs');
      const baseTemplateContent = fs.readFileSync(baseTemplatePath, 'utf-8');
      const baseTemplate = Handlebars.compile(baseTemplateContent);

      const templatePath = path.join(
        templatesBasePath,
        templateName,
        'html.hbs',
      );
      const templateContent = fs.readFileSync(templatePath, 'utf-8');
      const template = Handlebars.compile(templateContent);

      const html = baseTemplate({
        subject: templateName,
        year: new Date().getFullYear(),
        content: template(data),
      });

      return html;
    } catch (error) {
      this.logger.error('Failed to build HTML template:', error);
      throw new Error('Failed to build HTML template');
    }
  }
}
