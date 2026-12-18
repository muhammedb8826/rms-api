import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  HttpException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  In,
  LessThanOrEqual,
  MoreThan,
  Repository,
} from 'typeorm';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { compare, hash } from 'bcrypt';
import { isUUID } from 'class-validator';
import { Terminal } from './terminal.entity';
import { RestaurantSettings } from '../settings/restaurant-settings.entity';
import { RestaurantRecord } from '../settings/restaurant-record.entity';
import { Shift } from '../staff/shift.entity';
import { User } from '../users/user.entity';
import { UserRole } from '../../common/enums';
export type Operator = {
  id: string;
  role: UserRole;
  email: string;
  enrolledAt?: number;
  terminalId?: string;
  sid?: string;
};
const digest = (key: string) => createHash('sha256').update(key).digest('hex');
const privileged = (role: UserRole) =>
  [UserRole.MANAGER, UserRole.OWNER].includes(role);
const fields = { id: true, name: true, avatarUrl: true, role: true };
type Login = {
  user: User;
  terminalId: string;
  sid: string;
  timeout: number;
  expiresAt: Date;
};
@Injectable()
export class TerminalService {
  constructor(@InjectRepository(Terminal) private repo: Repository<Terminal>) {}
  async policy(m = this.repo.manager) {
    const prefs =
      (
        await m.findOne(RestaurantSettings, {
          where: {},
          order: { createdAt: 'ASC' },
        })
      )?.preferences || {};
    const staff = prefs['staff-config'] || {};
    return {
      enabled: staff['Enable fast employee switching'] !== false,
      shifts: staff['Require scheduled shift for PIN access'] === true,
      digits: staff['Terminal PIN length'] === '4' ? 4 : 6,
      attempts: Number(prefs.security?.['POS PIN max attempts'] || 5),
      timeout: Number(
        staff['POS operator timeout (seconds)'] ||
          prefs.workflow?.['Shared terminal timeout (seconds)'] ||
          30,
      ),
      hours: Number(staff['Terminal authorization (hours)'] || 12),
      refund: prefs.security?.['Require refund approval'] !== false,
      discount: staff['Require discount approval'] !== false,
      void: staff['Require void approval'] !== false,
    };
  }
  private audit(m: EntityManager, t: Terminal, actor: string, action: string) {
    return m.insert(RestaurantRecord, {
      module: 'audit',
      fields: {
        Time: new Date().toISOString(),
        Actor: actor,
        Action: action,
        Resource: t.name + ' / ' + t.id,
        Branch: 'Restaurant',
        Result: 'Recorded',
      },
    });
  }
  private admin(a: Operator) {
    if (!a.enrolledAt || !privileged(a.role))
      throw new ForbiddenException('Manager Keycloak login required');
  }
  async list(a: Operator) {
    this.admin(a);
    const devices = await this.repo.find({
      where: { expiresAt: MoreThan(new Date()) },
      order: { expiresAt: 'DESC' },
    });
    const people = await this.repo.manager.find(User, {
      select: fields,
      where: { isActive: true },
      order: { name: 'ASC' },
    });
    return {
      policy: await this.policy(),
      people: people.filter((p) => !privileged(p.role) || p.id === a.id),
      devices: devices.map((t) => ({
        id: t.id,
        name: t.name,
        expiresAt: t.expiresAt,
        seats: Object.keys(t.seats),
      })),
    };
  }
  async activate(a: Operator, name: string) {
    this.admin(a);
    const policy = await this.policy();
    if (!policy.enabled || !name.trim())
      throw new BadRequestException(
        'Enable fast switching and enter a device name',
      );
    const key = randomBytes(32).toString('hex');
    return this.repo.manager.transaction(async (m) => {
      const t = await m.save(Terminal, {
        name: name.trim(),
        digest: digest(key),
        expiresAt: new Date(Date.now() + policy.hours * 3600000),
        seats: {},
        session: null,
      });
      await this.audit(m, t, a.email, 'Authorized terminal');
      return { key, id: t.id };
    });
  }
  private async device(
    m: EntityManager,
    where: { id: string } | { digest: string },
    lock = false,
  ) {
    const t = await m.findOne(Terminal, {
      where,
      lock: lock ? { mode: 'pessimistic_write' } : undefined,
    });
    if (!t || t.expiresAt.getTime() <= Date.now())
      throw new UnauthorizedException('Terminal expired or revoked');
    return t;
  }
  async manage(a: Operator, id: string, userId?: string, pin?: string) {
    this.admin(a);
    return this.repo.manager.transaction(async (m) => {
      const t = await this.device(m, { id }, true);
      if (!userId) {
        await this.audit(m, t, a.email, 'Revoked terminal');
        await m.delete(Terminal, t.id);
        return { ok: true };
      }
      const person = await m.findOneBy(User, { id: userId });
      if (!person || (privileged(person.role) && person.id !== a.id))
        throw new ForbiddenException('Only set your own approval PIN');
      if (pin) {
        const p = await this.policy(m);
        if (!person.isActive || pin.length !== p.digits || !/^\d+$/.test(pin))
          throw new BadRequestException(
            'Expected ' + p.digits + ' digits for an active user',
          );
        t.seats[userId] = {
          hash: await hash(pin, 10),
          failures: 0,
          role: person.role,
          digits: p.digits,
        };
      } else delete t.seats[userId];
      if (t.session?.userId === userId) t.session = null;
      await m.save(t);
      await this.audit(
        m,
        t,
        a.email,
        (pin ? 'Set PIN for ' : 'Removed PIN for ') + person.name,
      );
      return { ok: true };
    });
  }
  async roster(key: string) {
    const t = await this.device(this.repo.manager, { digest: digest(key) });
    const p = await this.policy();
    if (!p.enabled) throw new ForbiddenException('Fast switching disabled');
    const users = await this.repo.manager.find(User, {
      select: fields,
      where: { id: In(Object.keys(t.seats)), isActive: true },
      order: { name: 'ASC' },
    });
    return {
      name: t.name,
      digits: p.digits,
      people: users
        .filter(
          (u) =>
            t.seats[u.id].role === u.role && t.seats[u.id].digits === p.digits,
        )
        .map((u) => ({
          ...u,
          approval: privileged(u.role),
          locked: t.seats[u.id].failures >= p.attempts,
        })),
    };
  }
  private async check(
    m: EntityManager,
    t: Terminal,
    userId: string,
    pin: string,
    manager: boolean,
  ) {
    const p = await this.policy(m);
    const seat = t.seats[userId];
    if (
      !p.enabled ||
      !seat ||
      seat.digits !== p.digits ||
      seat.failures >= p.attempts ||
      privileged(seat.role) !== manager
    )
      return null;
    const user = await m.findOneBy(User, {
      id: userId,
      isActive: true,
      role: seat.role,
    });
    if (!user) return null;
    if (!(await compare(pin, seat.hash))) {
      seat.failures++;
      await m.save(t);
      await this.audit(
        m,
        t,
        user.email,
        seat.failures >= p.attempts ? 'PIN locked' : 'Failed PIN attempt',
      );
      return null;
    }
    seat.failures = 0;
    await m.save(t);
    return user;
  }
  private async shift(m: EntityManager, employeeId: string) {
    const now = new Date();
    const shift = await m.findOne(Shift, {
      where: {
        employeeId,
        startTime: LessThanOrEqual(now),
        endTime: MoreThan(now),
      },
      order: { endTime: 'DESC' },
    });
    if (!shift) throw new ForbiddenException('No active scheduled shift');
    return shift.endTime;
  }
  async unlock(key: string, userId: string, pin: string): Promise<Login> {
    const login = await this.repo.manager.transaction(async (m) => {
      const t = await this.device(m, { digest: digest(key) }, true);
      const user = await this.check(m, t, userId, pin, false);
      if (!user) return null;
      const p = await this.policy(m);
      const end = p.shifts ? await this.shift(m, userId) : t.expiresAt;
      t.session = { id: randomUUID(), userId, touched: Date.now() };
      await m.save(t);
      await this.audit(m, t, user.email, 'Unlocked terminal');
      return {
        user,
        terminalId: t.id,
        sid: t.session.id,
        timeout: p.timeout,
        expiresAt: new Date(Math.min(+end, +t.expiresAt)),
      };
    });
    if (!login)
      throw new UnauthorizedException(
        'Incorrect PIN or locked profile. Ask a manager to reset your PIN.',
      );
    return login;
  }
  async validate(a: Operator) {
    if (!a.terminalId || !a.sid || privileged(a.role))
      throw new UnauthorizedException();
    const t = await this.device(this.repo.manager, { id: a.terminalId });
    const p = await this.policy();
    if (
      !p.enabled ||
      t.session?.id !== a.sid ||
      t.session.userId !== a.id ||
      t.seats[a.id]?.role !== a.role ||
      t.seats[a.id].digits !== p.digits ||
      Date.now() - t.session.touched >= p.timeout * 1000
    )
      throw new UnauthorizedException('Terminal locked');
    if (p.shifts)
      await this.shift(this.repo.manager, a.id).catch(() => {
        throw new UnauthorizedException('Shift ended');
      });
  }
  async touch(a: Operator, lock = false) {
    if (!a.terminalId || !a.sid) throw new ForbiddenException();
    return this.repo.manager.transaction(async (m) => {
      const t = await this.device(m, { id: a.terminalId! }, true);
      if (!t.session || t.session.id !== a.sid)
        throw new UnauthorizedException();
      if (lock) {
        t.session = null;
        await this.audit(m, t, a.email, 'Locked terminal');
      } else t.session.touched = Date.now();
      await m.save(t);
      return { ok: true };
    });
  }
  async approve(
    a: Operator,
    action: 'discount' | 'refund' | 'void',
    target: string,
    managerId?: string,
    pin?: string,
  ) {
    if (!a.terminalId || !(await this.policy())[action]) return;
    if (!managerId || !isUUID(managerId) || !pin || !/^\d{4,6}$/.test(pin))
      throw new HttpException('Manager approval required', 428);
    const ok = await this.repo.manager.transaction(async (m) => {
      const t = await this.device(m, { id: a.terminalId! }, true);
      if (!a.sid || t.session?.id !== a.sid) return false;
      const supervisor = await this.check(m, t, managerId, pin, true);
      if (!supervisor) return false;
      await this.audit(
        m,
        t,
        supervisor.email,
        'Approved ' + action + ' ' + target + ' for ' + a.email,
      );
      return true;
    });
    if (!ok) throw new ForbiddenException('Manager PIN incorrect or locked');
  }
}
