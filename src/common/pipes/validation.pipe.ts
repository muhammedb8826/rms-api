import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
  ValidationPipeOptions,
} from '@nestjs/common';

function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
): string[] {
  const messages: string[] = [];

  for (const error of errors) {
    const property = parent ? `${parent}.${error.property}` : error.property;
    if (error.constraints) {
      messages.push(
        ...Object.values(error.constraints).map(
          (message) => `${property}: ${message}`,
        ),
      );
    }
    if (error.children?.length) {
      messages.push(...flattenValidationErrors(error.children, property));
    }
  }

  return messages;
}

export function createValidationPipe(
  options: ValidationPipeOptions = {},
): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
    transformOptions: { enableImplicitConversion: true },
    exceptionFactory: (errors: ValidationError[]) => {
      const messages = flattenValidationErrors(errors);
      return new BadRequestException({
        message: messages.length ? messages : ['Validation failed'],
        error: 'Bad Request',
        details: errors,
      });
    },
    ...options,
  });
}
