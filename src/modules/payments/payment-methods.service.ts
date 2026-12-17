import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  CreatePaymentMethodDto,
  UpdatePaymentMethodDto,
} from './dto/payment-method.dto';
import { PaymentMethodEntity } from './payment-method.entity';

const DEFAULT_METHODS: Array<{
  code: string;
  name: string;
  affectsCashDrawer: boolean;
  requiresReference: boolean;
  sortOrder: number;
}> = [
  {
    code: 'cash',
    name: 'Cash',
    affectsCashDrawer: true,
    requiresReference: false,
    sortOrder: 0,
  },
  {
    code: 'card',
    name: 'Card',
    affectsCashDrawer: false,
    requiresReference: true,
    sortOrder: 1,
  },
  {
    code: 'telebirr',
    name: 'Telebirr',
    affectsCashDrawer: false,
    requiresReference: true,
    sortOrder: 2,
  },
  {
    code: 'mpesa',
    name: 'M-PESA',
    affectsCashDrawer: false,
    requiresReference: true,
    sortOrder: 3,
  },
];

@Injectable()
export class PaymentMethodsService implements OnModuleInit {
  constructor(
    @InjectRepository(PaymentMethodEntity)
    private readonly methodsRepo: Repository<PaymentMethodEntity>,
  ) {}

  async onModuleInit() {
    await this.ensureDefaults();
  }

  async ensureDefaults() {
    for (const def of DEFAULT_METHODS) {
      const existing = await this.methodsRepo.findOne({
        where: { code: def.code },
      });
      if (!existing) {
        await this.methodsRepo.save(this.methodsRepo.create(def));
      }
    }
  }

  listActive() {
    return this.methodsRepo.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  listAll() {
    return this.methodsRepo.find({
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  async findByCode(code: string) {
    return this.methodsRepo.findOne({ where: { code } });
  }

  async requireActiveByCode(code: string) {
    const method = await this.methodsRepo.findOne({
      where: { code, isActive: true },
    });
    if (!method) {
      throw new NotFoundException(`Payment method "${code}" is not available`);
    }
    return method;
  }

  async findActiveByCodes(codes: string[]) {
    if (!codes.length) return [];
    return this.methodsRepo.find({
      where: { code: In(codes), isActive: true },
    });
  }

  async cashAffectingCodes() {
    const rows = await this.methodsRepo.find({
      where: { affectsCashDrawer: true },
      select: ['code'],
    });
    return rows.map((r) => r.code);
  }

  async create(dto: CreatePaymentMethodDto) {
    const code = dto.code.trim().toLowerCase();
    const taken = await this.methodsRepo.findOne({ where: { code } });
    if (taken) {
      throw new ConflictException(`Payment method code "${code}" exists`);
    }
    const maxSort = await this.methodsRepo
      .createQueryBuilder('m')
      .select('MAX(m.sortOrder)', 'max')
      .getRawOne<{ max: string | null }>();
    const sortOrder =
      dto.sortOrder ?? (maxSort?.max != null ? Number(maxSort.max) + 1 : 0);

    return this.methodsRepo.save(
      this.methodsRepo.create({
        code,
        name: dto.name.trim(),
        affectsCashDrawer: dto.affectsCashDrawer ?? false,
        requiresReference: dto.requiresReference ?? false,
        isActive: dto.isActive ?? true,
        sortOrder,
      }),
    );
  }

  async update(id: string, dto: UpdatePaymentMethodDto) {
    const method = await this.methodsRepo.findOne({ where: { id } });
    if (!method) {
      throw new NotFoundException('Payment method not found');
    }
    if (dto.name !== undefined) method.name = dto.name.trim();
    if (dto.affectsCashDrawer !== undefined) {
      method.affectsCashDrawer = dto.affectsCashDrawer;
    }
    if (dto.requiresReference !== undefined) {
      method.requiresReference = dto.requiresReference;
    }
    if (dto.isActive !== undefined) method.isActive = dto.isActive;
    if (dto.sortOrder !== undefined) method.sortOrder = dto.sortOrder;
    return this.methodsRepo.save(method);
  }
}
