import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { hash } from 'bcrypt';
import db from '../src/database/data-source';
import { UserRole } from '../src/common/enums';
import { User } from '../src/modules/users/user.entity';

import { Terminal } from '../src/modules/auth/terminal.entity';
import { TerminalService } from '../src/modules/auth/terminal.service';
import { RestaurantSettings } from '../src/modules/settings/restaurant-settings.entity';
import { Shift } from '../src/modules/staff/shift.entity';
async function run() {
  await db.initialize();
  const runner = db.createQueryRunner();
  await runner.startTransaction();
  try {
    const users = runner.manager.getRepository(User);
    const entries = runner.manager.getRepository(Terminal);
    const auth = new TerminalService(entries);
    const settings = await runner.manager.findOneOrFail(RestaurantSettings, {
      where: {},
      order: { createdAt: 'ASC' },
    });
    settings.preferences = {
      ...settings.preferences,
      'staff-config': {
        'Enable fast employee switching': true,
        'Terminal PIN length': '6',
      },
      security: { 'POS PIN max attempts': '5' },
    };
    await runner.manager.save(settings);
    const password = randomUUID();
    const pin = '012345';
    const create = (role = UserRole.WAITER) =>
      users.save(
        users.create({
          name: 'POS test',
          email: randomUUID() + '@example.invalid',
          passwordHash,
          role,
        }),
      );
    const passwordHash = await hash(password, 4);
    const a = await create();
    const b = await create(UserRole.CASHIER);
    const admin = { ...(await create(UserRole.MANAGER)), enrolledAt: 1 };
    await assert.rejects(auth.activate({ ...a, enrolledAt: 1 }, 'POS'));
    const { key, id } = await auth.activate(admin, 'Front desk');
    for (const p of [a, b, admin]) await auth.manage(admin, id, p.id, pin);
    assert.equal((await auth.roster(key)).people.length, 3);
    await assert.rejects(auth.unlock(key, admin.id, pin));
    const waiter = { ...a, ...(await auth.unlock(key, a.id, pin)) };
    await auth.validate(waiter);
    const cashier = { ...b, ...(await auth.unlock(key, b.id, pin)) };
    await assert.rejects(auth.validate(waiter));
    await auth.validate(cashier);
    await assert.rejects(auth.approve(cashier, 'discount', 'test'));
    await assert.rejects(auth.approve(cashier, 'discount', 'test', a.id, pin));
    await auth.approve(cashier, 'refund', 'test', admin.id, pin);
    await auth.touch(cashier, true);
    await assert.rejects(auth.validate(cashier));
    for (let i = 0; i < 5; i++)
      await assert.rejects(auth.unlock(key, b.id, '111111'));
    await assert.rejects(auth.unlock(key, b.id, pin));
    await auth.manage(admin, id, b.id, pin);
    settings.preferences['staff-config'][
      'Require scheduled shift for PIN access'
    ] = true;
    await runner.manager.save(settings);
    await assert.rejects(auth.unlock(key, b.id, pin));
    await runner.manager.save(Shift, {
      employeeId: b.id,
      startTime: new Date(Date.now() - 10000),
      endTime: new Date(Date.now() + 60000),
    });
    const active = { ...b, ...(await auth.unlock(key, b.id, pin)) };
    await auth.validate(active);
    await auth.manage(admin, id);
    await assert.rejects(auth.validate(active));
    await assert.rejects(auth.roster(key));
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
