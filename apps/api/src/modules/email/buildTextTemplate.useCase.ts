import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../shared/useCases/use_case.interface';
import * as path from 'path';
import * as fs from 'fs';
import * as Handlebars from 'handlebars';

type Params = {
  templateName: string;
  data: Record<string, any>;
};

type Response = string;

@Injectable()
export class BuildTextTemplateUseCase implements IUseCase<Params, Response> {
  constructor() {}

  public async execute(params: Params): Promise<Response> {
    const { templateName, data } = params;

    const templatesBasePath = path.join(__dirname, 'templates');

    const templatePath = path.join(templatesBasePath, templateName, 'text.txt');
    const templateContent = fs.readFileSync(templatePath, 'utf-8');
    const template = Handlebars.compile(templateContent);

    return template(data);
  }
}
