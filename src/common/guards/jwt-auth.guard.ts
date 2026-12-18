import { requireSubscription } from '../../modules/auth/subscription';
import type { ExecutionContext } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<T>(
    err: unknown,
    user: T,
    info: unknown,
    context: ExecutionContext,
    status?: unknown,
  ): T {
    const valid = super.handleRequest<T>(err, user, info, context, status);
    requireSubscription();
    return valid;
  }
}
