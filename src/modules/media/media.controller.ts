import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiMessage } from '../../common/decorators/api-message.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { MediaService } from './media.service';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

@Controller('media')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('upload')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @RequirePermissions('media.write')
  @ApiMessage('File uploaded successfully')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_FILE_BYTES },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.mediaService.upload(file, req.user?.id);
  }

  @Get()
  @RequirePermissions('media.read')
  list(@Query() query: PaginationQueryDto) {
    return this.mediaService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('media.read')
  findOne(@Param('id') id: string) {
    return this.mediaService.findOne(id);
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @RequirePermissions('media.write')
  @ApiMessage('Media deleted successfully')
  remove(@Param('id') id: string) {
    return this.mediaService.remove(id);
  }
}
