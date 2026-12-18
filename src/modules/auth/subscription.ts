import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import { readFileSync } from 'node:fs';

export function subscription() {
  let plan = 'Unassigned',
    renewOn = '',
    cycle = '',
    suspended = false;
  try {
    const data = JSON.parse(
      readFileSync(
        process.env.RMS_LICENSE_FILE || '.rms-subscription.json',
        'utf8',
      ),
    );
    ({ plan, renewOn, cycle, suspended } = data);
    if (
      !['Starter', 'Professional', 'Enterprise'].includes(plan) ||
      !['Monthly', 'Annual'].includes(cycle) ||
      typeof suspended !== 'boolean' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(renewOn) ||
      new Date(renewOn).toISOString().slice(0, 10) !== renewOn
    )
      throw new Error();
  } catch (error) {
    if (error.code !== 'ENOENT')
      throw new ServiceUnavailableException(
        'Invalid restaurant subscription configuration',
      );
  }
  const status = !renewOn
    ? 'Inactive'
    : suspended
      ? 'Suspended'
      : Date.now() >= Date.parse(renewOn)
        ? 'Expired'
        : 'Active';
  return {
    plan,
    renewOn,
    cycle,
    status,
    contact:
      process.env.RMS_BILLING_CONTACT ||
      'Contact your subscription administrator',
  };
}
export function requireSubscription() {
  if (subscription().status !== 'Active')
    throw new HttpException('Restaurant subscription required', 402);
}
