import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'fs';
import { extname, join } from 'path';
import { ILike, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  normalizeSortOrder,
  paginateRepository,
} from '../../common/utils/pagination.util';
import { MediaAsset } from './media-asset.entity';

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

@Injectable()
export class MediaService implements OnModuleInit {
  private readonly uploadDir: string;

  constructor(
    @InjectRepository(MediaAsset)
    private readonly mediaRepo: Repository<MediaAsset>,
    private readonly config: ConfigService,
  ) {
    this.uploadDir = this.config.get<string>(
      'UPLOAD_DIR',
      join(process.cwd(), 'uploads'),
    );
  }

  onModuleInit() {
    if (!existsSync(this.uploadDir)) {
      mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  getUploadDir() {
    return this.uploadDir;
  }

  async upload(
    file: Express.Multer.File | undefined,
    uploadedById?: string,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException(
        'Only JPEG, PNG, WebP, and GIF images are allowed',
      );
    }

    const ext =
      EXT_BY_MIME[file.mimetype] ||
      extname(file.originalname).toLowerCase() ||
      '.bin';
    const filename = `${randomUUID()}${ext}`;
    const absolutePath = join(this.uploadDir, filename);

    writeFileSync(absolutePath, file.buffer);

    const asset = this.mediaRepo.create({
      filename,
      originalName: file.originalname || filename,
      mimeType: file.mimetype,
      size: file.size,
      url: `/uploads/${filename}`,
      uploadedById: uploadedById ?? null,
    });

    return this.mediaRepo.save(asset);
  }

  findAll(query: PaginationQueryDto = {}) {
    const search = query.search?.trim();
    return paginateRepository(this.mediaRepo, query, {
      where: search
        ? [
            { originalName: ILike(`%${search}%`) },
            { filename: ILike(`%${search}%`) },
          ]
        : undefined,
      order: { createdAt: normalizeSortOrder(query.sortOrder || 'DESC') },
    });
  }

  async findOne(id: string) {
    const asset = await this.mediaRepo.findOne({ where: { id } });
    if (!asset) {
      throw new NotFoundException('Media asset not found');
    }
    return asset;
  }

  async remove(id: string) {
    const asset = await this.findOne(id);
    const absolutePath = join(this.uploadDir, asset.filename);
    if (existsSync(absolutePath)) {
      try {
        unlinkSync(absolutePath);
      } catch {
        // File missing on disk should not block DB cleanup.
      }
    }
    await this.mediaRepo.remove(asset);
    return { deleted: true };
  }
}
