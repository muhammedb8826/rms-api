import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { hash } from 'bcrypt';
import { In, Not, Repository } from 'typeorm';
import {
  ALL_PERMISSION_CODES,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  PermissionCode,
  codesFromLegacyFlags,
  flagsFromPermissions,
} from '../../common/constants/permissions';
import { UserRole } from '../../common/enums';
import { User } from '../users/user.entity';
import { Permission } from './permission.entity';
import { RolePermission } from './role-permission.entity';
import { UserPermission } from './user-permission.entity';

@Injectable()
export class PermissionsService implements OnModuleInit {
  constructor(
    @InjectRepository(Permission)
    private readonly permissionsRepo: Repository<Permission>,
    @InjectRepository(RolePermission)
    private readonly rolePermissionsRepo: Repository<RolePermission>,
    @InjectRepository(UserPermission)
    private readonly userPermissionsRepo: Repository<UserPermission>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  async onModuleInit() {
    await this.ensureCatalogSeeded();
  }

  async ensureCatalogSeeded() {
    const newlyCreated: Permission[] = [];

    for (const def of PERMISSION_DEFINITIONS) {
      const existing = await this.permissionsRepo.findOne({
        where: { code: def.code },
      });
      if (existing) {
        existing.name = def.name;
        existing.module = def.module;
        await this.permissionsRepo.save(existing);
      } else {
        const created = await this.permissionsRepo.save(
          this.permissionsRepo.create({
            code: def.code,
            name: def.name,
            module: def.module,
            description: null,
          }),
        );
        newlyCreated.push(created);
      }
    }

    const roleCount = await this.rolePermissionsRepo.count();
    if (roleCount === 0) {
      await this.seedDefaultRolePermissions();
    } else if (newlyCreated.length) {
      await this.grantNewPermissionsToDefaultRoles(newlyCreated);
    }

    const userPermCount = await this.userPermissionsRepo.count();
    if (userPermCount === 0) {
      await this.backfillUserPermissionsFromLegacy();
    } else if (newlyCreated.length) {
      await this.grantNewPermissionsToMatchingUsers(newlyCreated);
    }
  }

  /** Add newly introduced catalog codes onto role presets that include them by default. */
  private async grantNewPermissionsToDefaultRoles(permissions: Permission[]) {
    for (const role of Object.values(UserRole)) {
      const defaults = new Set(DEFAULT_ROLE_PERMISSIONS[role] ?? []);
      for (const permission of permissions) {
        if (!defaults.has(permission.code as PermissionCode)) {
          continue;
        }
        const exists = await this.rolePermissionsRepo.findOne({
          where: { role, permissionId: permission.id },
        });
        if (!exists) {
          await this.rolePermissionsRepo.save(
            this.rolePermissionsRepo.create({
              role,
              permissionId: permission.id,
            }),
          );
        }
      }
    }
  }

  /**
   * Keep existing user override rows in sync for brand-new catalog codes
   * when the user's role default includes them (e.g. media.* for managers).
   */
  private async grantNewPermissionsToMatchingUsers(permissions: Permission[]) {
    const users = await this.usersRepo.find();
    for (const user of users) {
      if (user.role === UserRole.OWNER) continue;
      const defaults = new Set(DEFAULT_ROLE_PERMISSIONS[user.role] ?? []);
      const existingRows = await this.userPermissionsRepo.find({
        where: { userId: user.id },
      });
      if (!existingRows.length) continue;

      const have = new Set(existingRows.map((r) => r.permissionId));
      for (const permission of permissions) {
        if (!defaults.has(permission.code as PermissionCode)) {
          continue;
        }
        if (have.has(permission.id)) continue;
        await this.userPermissionsRepo.save(
          this.userPermissionsRepo.create({
            userId: user.id,
            permissionId: permission.id,
          }),
        );
      }
    }
  }

  private async seedDefaultRolePermissions() {
    const all = await this.permissionsRepo.find();
    const byCode = new Map(all.map((p) => [p.code, p]));

    for (const role of Object.values(UserRole)) {
      const codes = DEFAULT_ROLE_PERMISSIONS[role] ?? [];
      for (const code of codes) {
        const permission = byCode.get(code);
        if (!permission) continue;
        await this.rolePermissionsRepo.save(
          this.rolePermissionsRepo.create({
            role,
            permissionId: permission.id,
          }),
        );
      }
    }
  }

  private async backfillUserPermissionsFromLegacy() {
    const users = await this.usersRepo.find();
    for (const user of users) {
      const codes = codesFromLegacyFlags(user.role, {
        canAccessCashDrawer: user.canAccessCashDrawer,
        canVoidOrders: user.canVoidOrders,
        canViewSensitiveReports: user.canViewSensitiveReports,
      });
      await this.replaceUserPermissionCodes(user.id, codes, false);
      await this.syncLegacyFlags(user.id, codes);
    }
  }

  listCatalog() {
    return this.permissionsRepo.find({
      order: { module: 'ASC', code: 'ASC' },
    });
  }

  async listRoles() {
    const roles = Object.values(UserRole);
    const result: Array<{
      role: UserRole;
      label: string;
      permissions: string[];
    }> = [];
    for (const role of roles) {
      const permissions = await this.getRolePermissionCodes(role);
      result.push({
        role,
        label: role.charAt(0).toUpperCase() + role.slice(1),
        permissions,
      });
    }
    return result;
  }

  async getRolePermissionCodes(role: UserRole): Promise<string[]> {
    const rows = await this.rolePermissionsRepo.find({
      where: { role },
      relations: { permission: true },
    });
    return rows.map((r) => r.permission.code).sort();
  }

  async updateRolePermissions(role: UserRole, permissionCodes: string[]) {
    if (!Object.values(UserRole).includes(role)) {
      throw new BadRequestException('Invalid role');
    }
    this.assertKnownCodes(permissionCodes);

    const permissions = await this.permissionsRepo.find({
      where: { code: In(permissionCodes) },
    });

    await this.rolePermissionsRepo.delete({ role });
    if (permissions.length) {
      await this.rolePermissionsRepo.save(
        permissions.map((permission) =>
          this.rolePermissionsRepo.create({
            role,
            permissionId: permission.id,
          }),
        ),
      );
    }

    return {
      role,
      permissions: await this.getRolePermissionCodes(role),
    };
  }

  async getEffectivePermissionCodes(userId: string): Promise<string[]> {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role === UserRole.OWNER) {
      return [...ALL_PERMISSION_CODES];
    }

    const rows = await this.userPermissionsRepo.find({
      where: { userId },
      relations: { permission: true },
    });

    if (rows.length > 0) {
      return rows.map((r) => r.permission.code).sort();
    }

    return this.getRolePermissionCodes(user.role);
  }

  async getUserPermissionsView(userId: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const roleDefaults = await this.getRolePermissionCodes(user.role);
    const overrideRows = await this.userPermissionsRepo.find({
      where: { userId },
      relations: { permission: true },
    });
    const overrides = overrideRows.map((r) => r.permission.code).sort();
    const effective = await this.getEffectivePermissionCodes(userId);
    const flags = flagsFromPermissions(effective);

    return {
      userId,
      role: user.role,
      roleDefaults,
      overrides,
      effective,
      ...flags,
    };
  }

  async applyRoleDefaultsToUser(userId: string, role: UserRole) {
    const codes = await this.getRolePermissionCodes(role);
    const fallback = DEFAULT_ROLE_PERMISSIONS[role] ?? [];
    await this.replaceUserPermissionCodes(
      userId,
      codes.length ? codes : fallback,
      true,
    );
  }

  async updateUserPermissions(
    userId: string,
    data: {
      role?: UserRole;
      permissionCodes?: string[];
      isActive?: boolean;
      hourlyRate?: number;
      name?: string;
      email?: string;
      password?: string;
      phone?: string | null;
      avatarUrl?: string | null;
      address?: string | null;
      hireDate?: string | null;
      employmentType?: string | null;
      notes?: string | null;
      assignedTableIds?: string[] | null;
      canAccessCashDrawer?: boolean;
      canVoidOrders?: boolean;
      canViewSensitiveReports?: boolean;
    },
  ) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (data.role !== undefined) {
      user.role = data.role;
    }
    if (data.isActive !== undefined) {
      user.isActive = data.isActive;
    }
    if (data.hourlyRate !== undefined) {
      user.hourlyRate = data.hourlyRate;
    }
    if (data.name !== undefined) {
      const trimmed = data.name.trim();
      if (!trimmed) {
        throw new BadRequestException('Name is required');
      }
      user.name = trimmed;
    }
    if (data.email !== undefined) {
      const email = data.email.trim().toLowerCase();
      if (!email) {
        throw new BadRequestException('Email is required');
      }
      const taken = await this.usersRepo.findOne({
        where: { email, id: Not(userId) },
      });
      if (taken) {
        throw new ConflictException('Email already registered');
      }
      user.email = email;
    }
    if (data.password !== undefined) {
      const password = data.password.trim();
      if (password.length < 6) {
        throw new BadRequestException('Password must be at least 6 characters');
      }
      user.passwordHash = await hash(password, 10);
    }
    if (data.phone !== undefined) {
      user.phone = data.phone?.trim() || null;
    }
    if (data.avatarUrl !== undefined) {
      user.avatarUrl = data.avatarUrl?.trim() || null;
    }
    if (data.address !== undefined) {
      user.address = data.address?.trim() || null;
    }
    if (data.hireDate !== undefined) {
      user.hireDate = data.hireDate || null;
    }
    if (data.employmentType !== undefined) {
      user.employmentType = data.employmentType?.trim() || null;
    }
    if (data.notes !== undefined) {
      user.notes = data.notes?.trim() || null;
    }
    if (data.assignedTableIds !== undefined) {
      user.assignedTableIds = data.assignedTableIds?.length
        ? data.assignedTableIds
        : null;
    }

    let codes: string[] | undefined = data.permissionCodes;

    if (
      codes === undefined &&
      (data.canAccessCashDrawer !== undefined ||
        data.canVoidOrders !== undefined ||
        data.canViewSensitiveReports !== undefined)
    ) {
      const current = await this.getEffectivePermissionCodes(userId);
      const next = new Set(current);
      if (data.canAccessCashDrawer !== undefined) {
        if (data.canAccessCashDrawer) next.add('cash.drawer');
        else next.delete('cash.drawer');
      }
      if (data.canVoidOrders !== undefined) {
        if (data.canVoidOrders) {
          next.add('orders.void');
          next.add('payments.refund');
        } else {
          next.delete('orders.void');
          next.delete('payments.refund');
        }
      }
      if (data.canViewSensitiveReports !== undefined) {
        if (data.canViewSensitiveReports) next.add('reports.sensitive');
        else next.delete('reports.sensitive');
      }
      codes = [...next];
    }

    await this.usersRepo.save(user);

    if (data.role !== undefined && codes === undefined) {
      await this.applyRoleDefaultsToUser(userId, user.role);
    } else if (codes !== undefined) {
      this.assertKnownCodes(codes);
      await this.replaceUserPermissionCodes(userId, codes, true);
    }

    const effective = await this.getEffectivePermissionCodes(userId);
    await this.syncLegacyFlags(userId, effective);

    return this.getUserPermissionsView(userId);
  }

  private async replaceUserPermissionCodes(
    userId: string,
    codes: string[],
    replace: boolean,
  ) {
    const unique = [...new Set(codes)];
    const permissions = await this.permissionsRepo.find({
      where: { code: In(unique) },
    });

    if (replace) {
      await this.userPermissionsRepo.delete({ userId });
    }

    if (!permissions.length) return;

    await this.userPermissionsRepo.save(
      permissions.map((permission) =>
        this.userPermissionsRepo.create({
          userId,
          permissionId: permission.id,
        }),
      ),
    );
  }

  private async syncLegacyFlags(userId: string, codes: string[]) {
    const flags = flagsFromPermissions(codes);
    await this.usersRepo.update(userId, flags);
  }

  private assertKnownCodes(codes: string[]) {
    const known = new Set(ALL_PERMISSION_CODES);
    const unknown = codes.filter((c) => !known.has(c as never));
    if (unknown.length) {
      throw new BadRequestException(
        `Unknown permission codes: ${unknown.join(', ')}`,
      );
    }
  }
}
