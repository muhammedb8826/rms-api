const fs = require('node:fs');
require('dotenv').config({ quiet: true });
const file = process.env.RMS_LICENSE_FILE || '.rms-subscription.json';
const [action, renewOn, plan = 'Professional', cycle = 'Monthly'] =
  process.argv.slice(2);
const previous = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, 'utf8'))
  : null;
if (action === 'status') {
  console.log(previous || 'Inactive');
  process.exit(0);
}
let next;
if (
  action === 'activate' &&
  /^\d{4}-\d{2}-\d{2}$/.test(renewOn) &&
  Date.parse(renewOn) > Date.now() &&
  new Date(renewOn).toISOString().slice(0, 10) === renewOn &&
  ['Starter', 'Professional', 'Enterprise'].includes(plan) &&
  ['Monthly', 'Annual'].includes(cycle)
) {
  next = { renewOn, plan, cycle, suspended: false };
} else if (previous && ['suspend', 'resume'].includes(action)) {
  next = { ...previous, suspended: action === 'suspend' };
} else
  throw Error(
    'Use activate YYYY-MM-DD [Starter|Professional|Enterprise] [Monthly|Annual], suspend, resume or status',
  );
const temp = file + '.' + process.pid;
fs.writeFileSync(temp, JSON.stringify(next), { mode: 0o600, flag: 'wx' });
fs.renameSync(temp, file);
console.log(next);
