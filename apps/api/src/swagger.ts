import { INestApplication } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

/**
 * API docs list every route, so they are off in production unless
 * ENABLE_SWAGGER=true. ENABLE_SWAGGER=false turns them off anywhere.
 */
export function isSwaggerEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.ENABLE_SWAGGER === 'true') return true;
  if (env.ENABLE_SWAGGER === 'false') return false;
  return env.NODE_ENV !== 'production';
}

export function setupSwagger(app: INestApplication): boolean {
  if (!isSwaggerEnabled()) return false;

  const options = new DocumentBuilder()
    .setTitle('Nest.js example API')
    .setDescription('API Documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup('documentation', app, document);
  return true;
}
