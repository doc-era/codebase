import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';

export interface ValidationIssue {
  property: string;
  key: string;
  params: Record<string, unknown>;
}

function flatten(errors: ValidationError[], prefix = ''): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const error of errors) {
    const property = prefix ? `${prefix}.${error.property}` : error.property;
    for (const message of Object.values(error.constraints ?? {})) {
      const params: Record<string, unknown> = { property };
      const value = error.value;
      if (['string', 'number', 'boolean'].includes(typeof value)) {
        params.value = value;
      }
      issues.push({ property, key: message, params });
    }
    if (error.children?.length) {
      issues.push(...flatten(error.children, property));
    }
  }
  return issues;
}

/**
 * `exceptionFactory` for ValidationPipe. Runs outside DI, so it only builds
 * the structured body; `AllExceptionsFilter` does the translating.
 */
export function validationExceptionFactory(
  errors: ValidationError[],
): BadRequestException {
  return new BadRequestException({ validation: flatten(errors) });
}

/** The app's global ValidationPipe (main.ts); specs use it to check DTOs. */
export function createAppValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: validationExceptionFactory,
  });
}
