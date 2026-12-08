import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../shared/useCases/use_case.interface';
import * as path from 'path';
import { compiledTemplate } from './template-cache';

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

    const template = await compiledTemplate(
      path.join(templatesBasePath, templateName, 'text.txt'),
    );

    return template(data);
  }
}
