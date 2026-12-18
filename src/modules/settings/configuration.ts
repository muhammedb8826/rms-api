import { BadRequestException } from '@nestjs/common';
import { design } from './design-schema';
import { RestaurantSettings } from './restaurant-settings.entity';
import { OrderFlowMode } from '../../common/enums';

export type Values = Record<string, string | boolean>;
export type Section = {
  title: string;
  desc: string;
  fields: string[][];
  toggles: (string | boolean)[][];
};
export const sections: Record<string, Section> = design.sections;

const columns: Record<string, keyof RestaurantSettings> = {
  'Restaurant name': 'restaurantName',
  'Contact phone': 'phone',
  'Contact email': 'email',
  'Receipt heading': 'receiptHeader',
  'Receipt footer': 'receiptFooter',
  'Show restaurant logo on receipt': 'printShowLogo',
  Currency: 'currency',
  'Default currency': 'currency',
  'Receipt width': 'printPaperWidthMm',
  'Paper width': 'printPaperWidthMm',
  'Order payment workflow': 'orderFlowMode',
  'Tax rate (configure approved rate)': 'taxRatePercent',
  'Service charge (%)': 'serviceChargePercent',
};

export function valuesFor(settings: RestaurantSettings, id: string) {
  const values: Values = {};
  for (const [label, initial] of [
    ...sections[id].fields,
    ...sections[id].toggles,
  ]) {
    const key = String(label);
    const column = columns[key];
    const raw = settings[column];
    if (column === 'orderFlowMode')
      values[key] =
        raw === OrderFlowMode.WAITER_FLOAT ? 'WAITER_ADVANCE' : 'STANDARD';
    else if (column === 'printPaperWidthMm') values[key] = String(raw) + ' mm';
    else if (column)
      values[key] = typeof raw === 'boolean' ? raw : String(raw ?? '');
    else values[key] = settings.preferences[id]?.[key] ?? initial;
  }
  return values;
}

export function patchSection(
  settings: RestaurantSettings,
  id: string,
  values: Values,
) {
  const schema = sections[id];
  if (!Object.hasOwn(sections, id))
    throw new BadRequestException('Unknown section');
  const clean: Values = {};
  for (const [label, initial, choices] of schema.fields) {
    const value = values[label];
    const reject = () => {
      throw new BadRequestException('Invalid ' + label);
    };
    if (typeof value !== 'string' || value.length > 500)
      throw new BadRequestException('Invalid ' + label);
    if (
      choices &&
      !choices.split(',').includes(value) &&
      value !== valuesFor(settings, id)[label]
    )
      reject();
    if (
      /^\d+$/.test(initial) &&
      (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) > 1e9)
    )
      reject();
    if (/^\d\d:\d\d$/.test(initial) && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
      reject();
    if (initial.startsWith('#') && !/^#[0-9a-f]{6}$/i.test(value)) reject();
    if (
      ['Restaurant name', 'Brand name', 'Default branch'].includes(label) &&
      !value.trim()
    )
      reject();
    if (
      label === 'Session lifetime (minutes)' &&
      (!Number.isInteger(+value) || +value < 1 || +value > 1440)
    )
      reject();
    if (label === 'Timezone') {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value }).format();
      } catch {
        reject();
      }
    }
    if (
      label === 'Contact email' &&
      value &&
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)
    )
      reject();
    if (
      label === 'Terminal authorization (hours)' &&
      (!Number.isInteger(+value) || +value < 1 || +value > 720)
    )
      reject();
    if (
      label === 'POS PIN max attempts' &&
      (!Number.isInteger(+value) || +value < 1 || +value > 10)
    )
      reject();
    if (
      label.includes('timeout (seconds)') &&
      (!Number.isInteger(+value) || +value < 10 || +value > 86400)
    )
      reject();
    if (
      ['taxRatePercent', 'serviceChargePercent'].includes(columns[label]) &&
      +value > 100
    )
      reject();
    clean[label] = value.trim();
  }
  for (const [name] of schema.toggles) {
    const v = values[String(name)];
    if (typeof v !== 'boolean')
      throw new BadRequestException('Invalid ' + String(name));
    clean[String(name)] = v;
  }
  if (
    id === 'branch' &&
    !['Enable dine-in', 'Enable takeaway', 'Enable delivery'].some(
      (k) => clean[k],
    )
  )
    throw new BadRequestException('Keep at least one order channel enabled');
  if (
    id === 'kitchen-config' &&
    Number(clean['Warning after (minutes)']) >=
      Number(clean['Overdue after (minutes)'])
  )
    throw new BadRequestException('Overdue time must follow warning time');
  if (
    id === 'advance' &&
    Number(clean['Opening advance (ETB)']) >
      Number(clean['Maximum advance (ETB)'])
  )
    throw new BadRequestException('Opening amount exceeds the maximum');
  for (const [label, value] of Object.entries(clean)) {
    const col = columns[label];
    if (!col) continue;
    let raw: string | number | boolean = value;
    if (col === 'orderFlowMode')
      raw =
        value === 'WAITER_ADVANCE'
          ? OrderFlowMode.WAITER_FLOAT
          : OrderFlowMode.STANDARD;
    if (col === 'printPaperWidthMm') raw = parseInt(String(value), 10);
    if (col === 'serviceChargePercent' || col === 'taxRatePercent')
      raw = Number(value);
    Object.assign(settings, { [col]: raw });
    delete clean[label];
  }
  if (id === 'staff-config' || id === 'workflow') {
    const timeout =
      id === 'staff-config'
        ? clean['POS operator timeout (seconds)']
        : clean['Shared terminal timeout (seconds)'];
    const other = id === 'workflow' ? 'staff-config' : 'workflow';
    const label =
      other === 'workflow'
        ? 'Shared terminal timeout (seconds)'
        : 'POS operator timeout (seconds)';
    settings.preferences[other] = {
      ...settings.preferences[other],
      [label]: timeout,
    };
  }
  settings.preferences = { ...settings.preferences, [id]: clean };
}
