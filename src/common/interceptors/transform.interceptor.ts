import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { Observable, map } from 'rxjs';
import { API_MESSAGE_KEY } from '../decorators/api-message.decorator';
import { SKIP_RESPONSE_TRANSFORM_KEY } from '../decorators/skip-response-transform.decorator';
import { ApiSuccessResponse } from '../interfaces/api-response.interface';
import { PaginatedResult } from '../utils/pagination.util';

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T> | T>
{
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T> | T> {
    const skip = this.reflector.getAllAndOverride<boolean>(
      SKIP_RESPONSE_TRANSFORM_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (skip) {
      return next.handle();
    }

    const message = this.reflector.getAllAndOverride<string | undefined>(
      API_MESSAGE_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<Request>();

    return next.handle().pipe(
      map((payload) => {
        if (payload instanceof PaginatedResult) {
          return {
            success: true as const,
            data: payload.items as T,
            meta: payload.meta,
            ...(message ? { message } : {}),
            timestamp: new Date().toISOString(),
            path: request.url,
          };
        }

        return {
          success: true as const,
          data: payload,
          ...(message ? { message } : {}),
          timestamp: new Date().toISOString(),
          path: request.url,
        };
      }),
    );
  }
}
