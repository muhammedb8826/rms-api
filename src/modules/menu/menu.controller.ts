import {
  Body,
  Controller,
  Delete,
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
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CreateCategoryDto,
  CreateMenuItemDto,
  UpdateMenuItemDto,
} from './dto/menu.dto';
import { MenuService } from './menu.service';

@Controller('menu')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Post('categories')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('Category created successfully')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.menuService.createCategory(dto);
  }

  @Get('categories')
  findCategories() {
    return this.menuService.findCategories();
  }

  @Post('items')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('Menu item created successfully')
  createItem(@Body() dto: CreateMenuItemDto) {
    return this.menuService.createItem(dto);
  }

  @Get('items')
  findItems(@Query() query: PaginationQueryDto) {
    return this.menuService.findItems(query);
  }

  @Get('items/:id')
  findItem(@Param('id') id: string) {
    return this.menuService.findItem(id);
  }

  @Patch('items/:id')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  updateItem(
    @Param('id') id: string,
    @Body() dto: UpdateMenuItemDto,
    @CurrentUser() user: { email: string },
  ) {
    return this.menuService.updateItem(id, dto, user.email);
  }

  @Delete('items/:id')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  removeItem(@Param('id') id: string) {
    return this.menuService.removeItem(id);
  }
}
