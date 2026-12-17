import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcrypt';
import db from '../src/database/data-source';
import { UserRole } from '../src/common/enums';
import { AuthService } from '../src/modules/auth/auth.service';
import { PosEnrollment } from '../src/modules/auth/pos-enrollment.entity';
import { UsersService } from '../src/modules/users/users.service';
import { User } from '../src/modules/users/user.entity';
import { PermissionsService } from '../src/modules/permissions/permissions.service';

async function run() {
  await db.initialize();
  const runner = db.createQueryRunner();
  await runner.startTransaction();
  try {
    const users = runner.manager.getRepository(User);
    const entries = runner.manager.getRepository(PosEnrollment);
    const permissions = {
      getEffectivePermissionCodes: async () => [],
    } as unknown as PermissionsService;
    const auth = new AuthService(
      new UsersService(users, permissions, {} as never),
      permissions,
      new JwtService({ secret: randomUUID() }),
      entries,
    );
    const password = randomUUID();
    const pin = '012345';
    const create = () =>
      users.save(
        users.create({
          name: 'POS test',
          email: randomUUID() + '@example.invalid',
          passwordHash,
          role: UserRole.WAITER,
        }),
      );
    const passwordHash = await hash(password, 4);
    const a = await create();
    const b = await create();
    const first = await auth.enroll(a.id, { password, pin });
    const second = await auth.enroll(b.id, { password, pin });
    await assert.rejects(auth.unlock({ ...first, userId: b.id, pin }));
    for (const seat of [first, second, first]) {
      assert.equal((await auth.unlock({ ...seat, pin })).user.id, seat.userId);
    }
    for (let i = 0; i < 5; i++) {
      await assert.rejects(auth.unlock({ ...first, pin: '111111' }));
    }
    await assert.rejects(auth.unlock({ ...first, pin }));
    const renewed = await auth.enroll(a.id, { password, pin });
    await assert.rejects(auth.unlock({ ...first, pin }));
    assert.equal((await auth.unlock({ ...renewed, pin })).user.id, a.id);
    await entries.update(a.id, { expiresAt: new Date(0) });
    await assert.rejects(auth.unlock({ ...renewed, pin }));
    await users.update(b.id, { isActive: false });
    await assert.rejects(auth.unlock({ ...second, pin }));
    console.log('Shared POS checks passed');
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
    await db.destroy();
  }
}

void run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
