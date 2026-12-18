import { execFileSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { writeFileSync, rmSync } from 'node:fs';
import {
  subscription,
  requireSubscription,
} from '../src/modules/auth/subscription';

const file = '.rms-subscription.json.' + randomUUID();
process.env.RMS_LICENSE_FILE = file;
function cli(...args: string[]) {
  execFileSync(process.execPath, ['scripts/subscription.cjs', ...args], {
    stdio: 'pipe',
  });
}
function blocked() {
  assert.throws(requireSubscription, (error: any) => error.getStatus() === 402);
}
try {
  blocked();
  assert.throws(() => cli('activate', '2020-01-01'));
  assert.throws(() => cli('activate', '2099-02-30'));
  cli('activate', '2099-01-01', 'Starter', 'Annual');
  requireSubscription();
  assert.equal(subscription().plan, 'Starter');
  cli('suspend');
  blocked();
  cli('resume');
  requireSubscription();
  writeFileSync(
    file,
    JSON.stringify({
      ...subscription(),
      suspended: false,
      renewOn: '2020-01-01',
    }),
  );
  blocked();
  cli('activate', '2099-01-02');
  requireSubscription();
  console.log('Subscription activation, expiry, suspension and renewal passed');
} finally {
  rmSync(file, { force: true });
}
