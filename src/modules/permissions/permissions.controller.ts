import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiMessage } from '../../common/decorators/api-message.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UsersService } from '../users/users.service';
import {
  UpdateRolePermissionsDto,
  UpdateUserPermissionsDto,
} from './dto/permissions.dto';
import { PermissionsService } from './permissions.service';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class PermissionsController {
  constructor(
    private readonly permissionsService: PermissionsService,
    private readonly usersService: UsersService,
  ) {}

  @Get('permissions')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  listCatalog() {
    return this.permissionsService.listCatalog();
  }

  @Get('roles')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  listRoles() {
    return this.permissionsService.listRoles();
  }

  @Get('roles/:role/permissions')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  getRolePermissions(@Param('role') role: UserRole) {
    return this.permissionsService.getRolePermissionCodes(role);
  }

  @Patch('roles/:role/permissions')
  @Roles(UserRole.OWNER)
  @ApiMessage('Role permissions updated')
  updateRolePermissions(
    @Param('role') role: UserRole,
    @Body() dto: UpdateRolePermissionsDto,
  ) {
    return this.permissionsService.updateRolePermissions(
      role,
      dto.permissionCodes,
    );
  }

  @Get('users/:id/permissions')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  getUserPermissions(@Param('id') id: string) {
    return this.permissionsService.getUserPermissionsView(id);
  }

  @Patch('users/:id/permissions')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('User permissions updated')
  async updateUserPermissions(
    @Param('id') id: string,
    @Body() dto: UpdateUserPermissionsDto,
  ) {
    await this.permissionsService.updateUserPermissions(id, dto);
    return this.usersService.findPublicById(id);
  }
}
