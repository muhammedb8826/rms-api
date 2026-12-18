import { subscription } from '../auth/subscription';
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { IsInt, IsObject, Min } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { design } from './design-schema';
import { sections, valuesFor, patchSection } from './configuration';
import { RestaurantRecord } from './restaurant-record.entity';
import { RestaurantSettings } from './restaurant-settings.entity';
import { SettingsService } from './settings.service';

class SectionDto {
  @IsObject() values: Record<string, string | boolean>;
}
class RecordDto {
  @IsObject() fields: Record<string, string>;
}
class RevisionDto extends RecordDto {
  @IsInt() @Min(1) revision: number;
}

const types: Record<string, { fields: string[]; readonly?: boolean }> =
  design.records;
function clean(module: string, fields: Record<string, string>) {
  if (!Object.hasOwn(types, module) || types[module].readonly)
    throw new BadRequestException('Unknown or read-only register');
  const result: Record<string, string> = {};
  for (const definition of types[module].fields) {
    const [name, choices] = definition.split('|');
    const v = fields[name];
    if (
      typeof v !== 'string' ||
      v.length > 500 ||
      (choices && !choices.split(',').includes(v))
    )
      throw new BadRequestException('Invalid ' + name);
    result[name] = v.trim();
  }
  if (!Object.values(result)[0])
    throw new BadRequestException('Complete the first field');
  return result;
}
async function audit(
  manager: EntityManager,
  actor: string,
  action: string,
  resource: string,
) {
  await manager.insert(RestaurantRecord, {
    module: 'audit',
    fields: {
      Time: new Date().toISOString(),
      Actor: actor,
      Action: action,
      Resource: resource,
      Branch: 'Restaurant',
      Result: 'Saved',
    },
  });
}

@Controller('workspace')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.MANAGER, UserRole.OWNER)
export class WorkspaceController {
  constructor(
    @InjectRepository(RestaurantRecord)
    private records: Repository<RestaurantRecord>,
    private settings: SettingsService,
  ) {}
  @Get('configuration')
  async configuration() {
    const row = await this.settings.get();
    return Object.fromEntries(
      Object.entries(sections).map(([id, section]) => [
        id,
        {
          ...section,
          values: id === 'subscription' ? subscription() : valuesFor(row, id),
        },
      ]),
    );
  }
  @Patch('configuration/:section')
  async configure(
    @Param('section') section: string,
    @Body() dto: SectionDto,
    @CurrentUser() user: { email: string },
  ) {
    if (section === 'subscription')
      throw new BadRequestException('Subscription is managed by the operator');
    const { id } = await this.settings.get();
    return this.records.manager.transaction(async (manager) => {
      const row = await manager.findOneOrFail(RestaurantSettings, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      patchSection(row, section, dto.values);
      await manager.save(row);
      await audit(manager, user.email, 'Configure', section);
      return valuesFor(row, section);
    });
  }
  @Post('exports/:module')
  async exported(
    @Param('module') module: string,
    @CurrentUser() user: { email: string },
  ) {
    const title = design.groups
      .flatMap((g) => g.items)
      .find(([key]) => key === module)?.[1];
    if (!title) throw new BadRequestException('Invalid export');
    return this.records.save(
      this.records.create({
        module: 'exports',
        fields: {
          Report: title,
          'Requested by': user.email,
          Format: 'CSV',
          Date: new Date().toISOString(),
          Status: 'Generated',
        },
      }),
    );
  }
  @Get('registers/:module')
  list(@Param('module') module: string) {
    if (!Object.hasOwn(types, module))
      throw new BadRequestException('Unknown register');
    return this.records.find({
      where: { module },
      order: { updatedAt: 'DESC' },
    });
  }
  @Post('registers/:module')
  create(
    @Param('module') module: string,
    @Body() dto: RecordDto,
    @CurrentUser() user: { email: string },
  ) {
    const fields = clean(module, dto.fields);
    return this.records.manager.transaction(async (manager) => {
      const row = await manager.save(RestaurantRecord, { module, fields });
      await audit(manager, user.email, 'Create', module + '/' + row.id);
      return row;
    });
  }
  @Patch('registers/:module/:id')
  edit(
    @Param('module') module: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevisionDto,
    @CurrentUser() user: { email: string },
  ) {
    const fields = clean(module, dto.fields);
    return this.records.manager.transaction(async (manager) => {
      const result = await manager.update(
        RestaurantRecord,
        { id, module, revision: dto.revision },
        { fields },
      );
      if (!result.affected)
        throw new ConflictException('Record changed. Reload and try again.');
      await audit(manager, user.email, 'Update', module + '/' + id);
      return manager.findOneByOrFail(RestaurantRecord, { id });
    });
  }
  @Delete('registers/:module/:id')
  remove(
    @Param('module') module: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('revision', ParseIntPipe) revision: number,
    @CurrentUser() user: { email: string },
  ) {
    if (!Object.hasOwn(types, module) || types[module].readonly)
      throw new BadRequestException('Read-only register');
    return this.records.manager.transaction(async (manager) => {
      const result = await manager.delete(RestaurantRecord, {
        id,
        module,
        revision,
      });
      if (!result.affected)
        throw new ConflictException('Record changed. Reload and try again.');
      await audit(manager, user.email, 'Delete', module + '/' + id);
      return { id };
    });
  }
}
