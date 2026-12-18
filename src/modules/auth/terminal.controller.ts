import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';
import {
  APPROVAL,
  type ApprovalAction,
} from '../../common/decorators/approval.decorator';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
  Delete,
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TerminalService, type Operator } from './terminal.service';
import { requireSubscription } from './subscription';
import { AuthService } from './auth.service';
class NameDto {
  @IsString() @MaxLength(60) name: string;
}
class KeyDto {
  @Matches(/^[a-f0-9]{64}$/) key: string;
}
class PinDto {
  @IsUUID() userId: string;
  @Matches(/^(?:\d{4}|\d{6})$/) pin: string;
}
class UnlockDto extends PinDto {
  @Matches(/^[a-f0-9]{64}$/) key: string;
}
@Controller('auth/pos')
export class TerminalController {
  constructor(
    private terminals: TerminalService,
    private auth: AuthService,
  ) {}
  @Get('devices')
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() a: Operator) {
    return this.terminals.list(a);
  }
  @Post('devices')
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() a: Operator, @Body() dto: NameDto) {
    return this.terminals.activate(a, dto.name);
  }
  @Post('devices/:id')
  @UseGuards(JwtAuthGuard)
  pin(
    @CurrentUser() a: Operator,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PinDto,
  ) {
    return this.terminals.manage(a, id, dto.userId, dto.pin);
  }
  @Delete('devices/:id/:userId')
  @UseGuards(JwtAuthGuard)
  remove(
    @CurrentUser() a: Operator,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.terminals.manage(a, id, userId);
  }
  @Delete('devices/:id')
  @UseGuards(JwtAuthGuard)
  revoke(@CurrentUser() a: Operator, @Param('id', ParseUUIDPipe) id: string) {
    return this.terminals.manage(a, id);
  }
  @Post('roster') roster(@Body() dto: KeyDto) {
    requireSubscription();
    return this.terminals.roster(dto.key);
  }
  @Post('unlock') async unlock(@Body() dto: UnlockDto) {
    requireSubscription();
    const { user, ...session } = await this.terminals.unlock(
      dto.key,
      dto.userId,
      dto.pin,
    );
    return this.auth.buildAuthResponse(user, session);
  }
  @Post('touch')
  @UseGuards(JwtAuthGuard)
  touch(@CurrentUser() a: Operator) {
    return this.terminals.touch(a);
  }
  @Post('lock')
  @UseGuards(JwtAuthGuard)
  lock(@CurrentUser() a: Operator) {
    return this.terminals.touch(a, true);
  }
}

@Injectable()
export class ApprovalInterceptor implements NestInterceptor {
  constructor(
    private terminals: TerminalService,
    private reflector: Reflector,
  ) {}
  async intercept(ctx: ExecutionContext, next: CallHandler) {
    const r = ctx.switchToHttp().getRequest();
    const policy = this.reflector.get<ApprovalAction>(
      APPROVAL,
      ctx.getHandler(),
    );
    if (
      policy === 'refund' &&
      r.user.role === 'cashier' &&
      (!r.user.terminalId || !r.user.permissions.includes('payments.refund'))
    )
      throw new ForbiddenException(
        'Cashier refunds require an authorized terminal and refund permission',
      );
    if (policy && r.user?.terminalId) {
      const action =
        policy === 'new-order'
          ? Number(r.body?.discountPercent) > 0 ||
            Number(r.body?.discountAmount) > 0
            ? 'discount'
            : null
          : policy === 'order-status'
            ? r.body?.status === 'cancelled'
              ? 'void'
              : null
            : policy;
      if (action)
        await this.terminals.approve(
          r.user,
          action,
          r.params.id || 'new order',
          r.headers['x-supervisor'],
          r.headers['x-supervisor-pin'],
        );
    }
    return next.handle();
  }
}
