import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiMessage } from '../../common/decorators/api-message.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('User created successfully')
  create(@Body() dto: CreateUserDto) {
    return this.usersService.createStaff(dto);
  }

  @Get()
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  findAll(@Query() query: PaginationQueryDto) {
    return this.usersService.findAll(query);
  }

  @Get(':id')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  findOne(@Param('id') id: string) {
    return this.usersService.findPublicById(id);
  }

  @Patch(':id/permissions')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  updatePermissions(
    @Param('id') id: string,
    @Body()
    body: {
      role?: UserRole;
      canAccessCashDrawer?: boolean;
      canVoidOrders?: boolean;
      canViewSensitiveReports?: boolean;
      isActive?: boolean;
      hourlyRate?: number;
    },
  ) {
    return this.usersService.updatePermissions(id, body);
  }
}
