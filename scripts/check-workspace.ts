import { AnalyticsService } from '../src/modules/analytics/analytics.service';
import { Order } from '../src/modules/orders/order.entity';
import { OrderItem } from '../src/modules/orders/order-item.entity';
import { Payment } from '../src/modules/payments/payment.entity';
import { Recipe } from '../src/modules/recipes/recipe.entity';
import { MenuItem } from '../src/modules/menu/menu-item.entity';
import { MenuCategory } from '../src/modules/menu/menu-category.entity';
import { MenuService } from '../src/modules/menu/menu.service';
import assert from 'node:assert/strict';
import db from '../src/database/data-source';
import { SettingsService } from '../src/modules/settings/settings.service';
import { RestaurantRecord } from '../src/modules/settings/restaurant-record.entity';
import { RestaurantSettings } from '../src/modules/settings/restaurant-settings.entity';
import { WorkspaceController } from '../src/modules/settings/workspace.controller';
import { patchSection } from '../src/modules/settings/configuration';

async function run() {
  await db.initialize();
  const runner = db.createQueryRunner();
  await runner.startTransaction();
  try {
    const settings = new SettingsService(
      runner.manager.getRepository(RestaurantSettings),
    );
    const ctrl = new WorkspaceController(
      runner.manager.getRepository(RestaurantRecord),
      settings,
    );
    const analytics = new AnalyticsService(
      db.getRepository(Order),
      runner.manager.getRepository(OrderItem),
      db.getRepository(Payment),
      runner.manager.getRepository(Recipe),
      runner.manager.getRepository(MenuItem),
    );
    const overview = await analytics.overview({
      role: 'owner',
      permissions: ['reports.sensitive'],
    });
    assert.equal(overview.sales.length, 7);
    assert.ok(overview.recent.every((order) => !order.server?.passwordHash));
    console.log('Dashboard overview passed');
    const config = await ctrl.configuration();
    const user = { email: 'test@example.invalid' };
    const menu = new MenuService(
      runner.manager.getRepository(MenuCategory),
      runner.manager.getRepository(MenuItem),
    );
    const [item] = await runner.manager.find(MenuItem, { take: 1 });
    if (item) {
      await menu.updateItem(
        item.id,
        { isAvailable: !item.isAvailable },
        user.email,
      );
      const history = await ctrl.list('publication-history');
      assert.ok(
        history.some(
          ({ fields }) =>
            fields['Published by'] === user.email &&
            fields.Changes.includes(item.name),
        ),
      );
      console.log('Menu history passed');
    }
    assert.equal(Object.keys(config).length, 19);
    for (const [id, section] of Object.entries(config))
      patchSection(await settings.get(), id, section.values);
    const values = {
      ...config.branding.values,
      'Brand name': 'Test',
      'Receipt width': '58 mm',
    };
    await ctrl.configure('branding', { values }, user);
    assert.equal((await settings.get()).printPaperWidthMm, 58);
    assert.equal(
      (await ctrl.configuration()).branding.values['Brand name'],
      'Test',
    );
    assert.throws(() =>
      patchSection(new RestaurantSettings(), 'branding', {
        ...values,
        'Accent color': 'invalid',
      }),
    );
    const fields = {
      Employee: 'Test',
      'Leave type': 'Annual',
      Start: '2026-10-01',
      End: '2026-10-02',
      Days: '2',
      Status: 'Pending',
    };
    const r = await ctrl.create('leave', { fields }, user);
    const updated = await ctrl.edit(
      'leave',
      r.id,
      { fields: { ...fields, Status: 'Approved' }, revision: r.revision },
      user,
    );
    assert.equal(updated.revision, 2);
    await assert.rejects(
      ctrl.edit('leave', r.id, { fields, revision: 1 }, user),
    );
    await ctrl.remove('leave', r.id, 2, user);
    assert.ok(
      (await ctrl.list('audit')).some(
        (a) => a.fields.Resource === 'leave/' + r.id,
      ),
    );
    console.log(
      '19 sections, receipt mapping, validation, revision checks and register audit passed',
    );
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
    await db.destroy();
  }
}
void run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
