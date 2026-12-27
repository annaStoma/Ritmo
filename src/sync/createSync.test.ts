import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeEntry, makeScheduleGoal } from '../domain/testing';
import type { AppData, DayEntry } from '../domain/types';
import { createAppStore } from '../store/createAppStore';
import { createSync } from './createSync';
import { LoginCancelledError } from './googleAuth';
import { AccessExpiredError, OfflineError, type RemoteStorage } from './googleDrive';

const START: AppData = {
  version: 1,
  periods: [{ id: 'period', name: '2027', start: '2027-01-01', end: '2027-12-31' }],
  goals: [makeScheduleGoal()],
  entries: [],
};

/** Диск одного аккаунта в памяти. */
function makeDrive(email = 'me', name?: string) {
  let file: { id: string; revision: number; text: string } | null = null;
  let failure: Error | null = null;
  let created = 0;
  const run = <T>(action: () => T): Promise<T> =>
    failure ? Promise.reject(failure) : Promise.resolve(action());
  const info = () => (file ? { id: file.id, revision: String(file.revision) } : null);
  const remote = {
    getAccount: () => run(() => ({ id: email, email, ...(name && { name }) })),
    find: () => run(info),
    read: vi.fn(() => run(() => file?.text ?? '')),
    create: (_: string, text: string) =>
      run(() => {
        file = { id: `file${++created}`, revision: 1, text };
        return { id: file.id, revision: '1' };
      }),
    write: vi.fn((_: string, id: string, text: string) =>
      run(() => {
        file = { id, revision: (file?.revision ?? 0) + 1, text };
        return { id, revision: String(file.revision) };
      }),
    ),
  } satisfies RemoteStorage;
  return {
    remote,
    fail: (error: Error | null) => (failure = error),
    remove: () => (file = null),
    setText: (text: string) => (file = { id: 'file1', revision: 99, text }),
    getData: () => (file ? (JSON.parse(file.text) as AppData) : null),
  };
}

/** Браузер на одном из устройств. */
async function makeDevice(drive: ReturnType<typeof makeDrive>, data: AppData | null = null) {
  const map = new Map<string, string>();
  const app = createAppStore({ load: () => Promise.resolve(data), save: () => Promise.resolve() });
  await app.getState().load();
  const account = { drive };
  const requestToken = vi.fn(() =>
    Promise.resolve({ value: 'token', expiresAt: Date.now() + 3_600_000 }),
  );
  const sync = createSync({
    app,
    remote: {
      getAccount: () => account.drive.remote.getAccount(),
      find: () => account.drive.remote.find(),
      read: () => account.drive.remote.read(),
      create: (token, text) => account.drive.remote.create(token, text),
      write: (token, id, text) => account.drive.remote.write(token, id, text),
    },
    requestToken,
    storage: {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => void map.set(key, value),
      removeItem: (key) => void map.delete(key),
    },
  });
  return {
    app,
    sync,
    map,
    requestToken,
    account,
    status: () => sync.getState().status,
    connect: () => sync.getState().connect(),
    dates: () => app.getState().data.entries.map((entry) => entry.date),
    setEntries: (change: (entries: DayEntry[]) => DayEntry[]) =>
      app.getState().update((state) => ({ ...state, entries: change(state.entries) })),
  };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('синхронизация с Диском', () => {
  it('создаёт файл, а второе устройство получает данные из него', async () => {
    const drive = makeDrive();
    const computer = await makeDevice(drive, START);
    expect(computer.status()).toBe('off');
    await computer.connect();
    expect(computer.status()).toBe('synced');
    expect(drive.getData()).toEqual(START);

    const phone = await makeDevice(drive);
    await phone.connect();
    expect(phone.app.getState().data).toEqual(START);
    expect(drive.remote.write).not.toHaveBeenCalled();
  });

  it('имя из аккаунта берёт один раз и не заменяет своё', async () => {
    const drive = makeDrive('me', 'Анна Иванова');
    const computer = await makeDevice(drive, START);
    await computer.connect();
    expect(computer.app.getState().data.userName).toBe('Анна Иванова');

    computer.app.getState().update((data) => ({ ...data, userName: '' }));
    await computer.connect();
    expect(drive.getData()?.userName).toBe('');

    const phone = await makeDevice(drive);
    await phone.connect();
    expect(phone.app.getState().data.userName).toBe('');
  });

  it('объединяет отметки и удаления с двух устройств', async () => {
    const drive = makeDrive();
    const computer = await makeDevice(drive, { ...START, entries: [makeEntry('2027-01-01')] });
    const phone = await makeDevice(drive);
    await computer.connect();
    await phone.connect();

    computer.setEntries((entries) => [...entries, makeEntry('2027-01-04')]);
    phone.setEntries(() => [makeEntry('2027-01-06')]);
    await computer.connect();
    await phone.connect();
    await computer.connect();
    expect(phone.dates().sort()).toEqual(['2027-01-04', '2027-01-06']);
    expect(computer.dates().sort()).toEqual(['2027-01-04', '2027-01-06']);
  });

  it('данные прошлой версии не считаются изменёнными', async () => {
    const drive = makeDrive();
    const device = await makeDevice(drive, {
      ...START,
      goals: [makeScheduleGoal({ description: 'Подкачаться' })],
    });
    await device.connect();
    const old = { ...START, goals: [{ ...makeScheduleGoal(), title: 'Подкачаться' }] };
    const link = JSON.parse(device.map.get('ritmo:sync') ?? '') as { last: { base: unknown } };
    device.map.set('ritmo:sync', JSON.stringify({ ...link, last: { ...link.last, base: old } }));
    expect(device.sync.getState().hasUnsaved()).toBe(false);

    drive.setText(JSON.stringify({ ...old, goals: [{ ...old.goals[0], name: 'Форма' }] }));
    await device.connect();
    expect(device.app.getState().data.goals[0]?.name).toBe('Форма');
  });

  it('сама отправляет изменения после паузы, одним разом', async () => {
    const drive = makeDrive();
    const device = await makeDevice(drive, START);
    await device.connect();
    device.setEntries((entries) => [...entries, makeEntry('2027-01-01')]);
    device.setEntries((entries) => [...entries, makeEntry('2027-01-04')]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(drive.remote.write).toHaveBeenCalledTimes(1);
    expect(drive.getData()?.entries).toHaveLength(2);
  });

  it('не теряет отметку, сделанную во время отправки', async () => {
    const drive = makeDrive();
    const device = await makeDevice(drive, START);
    await device.connect();
    drive.remote.write.mockImplementationOnce((_, id, text) => {
      device.setEntries((entries) => [...entries, makeEntry('2027-01-04')]);
      drive.setText(text);
      return Promise.resolve({ id, revision: '99' });
    });
    device.setEntries((entries) => [...entries, makeEntry('2027-01-01')]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(device.dates()).toEqual(['2027-01-01', '2027-01-04']);
    expect(drive.getData()?.entries).toHaveLength(2);
  });

  it('когда доступ закончился, ждёт нажатия, а данные остаются', async () => {
    const drive = makeDrive();
    const device = await makeDevice(drive, START);
    await device.connect();
    await vi.advanceTimersByTimeAsync(3_600_000);
    device.setEntries((entries) => [...entries, makeEntry('2027-01-01')]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(device.status()).toBe('needsLogin');
    expect(device.requestToken).toHaveBeenCalledTimes(1);

    await device.connect();
    expect(device.requestToken).toHaveBeenLastCalledWith('me');
    expect(drive.getData()?.entries).toHaveLength(1);
  });

  it('переживает отозванный доступ и отсутствие сети', async () => {
    const drive = makeDrive();
    const device = await makeDevice(drive, START);
    await device.connect();
    drive.fail(new OfflineError());
    await device.sync.getState().sync();
    expect(device.status()).toBe('offline');
    drive.fail(new AccessExpiredError());
    await device.sync.getState().sync();
    expect(device.status()).toBe('needsLogin');
    drive.fail(null);
    await device.connect();
    expect(device.status()).toBe('synced');
  });

  it('закрытое окно Google это не ошибка', async () => {
    const device = await makeDevice(makeDrive(), START);
    device.requestToken.mockRejectedValueOnce(new LoginCancelledError());
    await device.connect();
    expect(device.sync.getState()).toMatchObject({ status: 'off', error: null });
  });
});

describe('защита данных', () => {
  it('не переписывает файл, который не удалось прочитать', async () => {
    const drive = makeDrive();
    const device = await makeDevice(drive, START);
    await device.connect();
    drive.setText('{"version":2}');
    await device.connect();
    expect(device.status()).toBe('error');
    expect(device.app.getState().data).toEqual(START);
    expect(drive.getData()).toEqual({ version: 2 });
  });

  it('удалённый с Диска файл создаёт заново, а не стирает данные', async () => {
    const drive = makeDrive();
    const device = await makeDevice(drive, START);
    await device.connect();
    drive.remove();
    await device.connect();
    expect(device.app.getState().data).toEqual(START);
    expect(drive.getData()).toEqual(START);
  });

  it('не отправляет данные в чужой аккаунт', async () => {
    const drive = makeDrive();
    const other = makeDrive('friend');
    const device = await makeDevice(drive, START);
    await device.connect();
    await vi.advanceTimersByTimeAsync(3_600_000);
    device.account.drive = other;
    await device.connect();
    expect(device.sync.getState().error).toContain('аккаунта me');
    expect(other.getData()).toBeNull();
  });

  it('выход очищает браузер, но не файл, и следующий аккаунт начинает с нуля', async () => {
    const drive = makeDrive();
    const other = makeDrive('friend');
    const device = await makeDevice(drive, START);
    await device.connect();
    await device.sync.getState().disconnect();
    await vi.advanceTimersByTimeAsync(5000);
    expect(device.status()).toBe('off');
    expect(device.app.getState().data.periods).toEqual([]);
    expect(drive.getData()).toEqual(START);

    device.account.drive = other;
    await device.connect();
    expect(other.getData()?.periods).toEqual([]);
  });

  it('после «Начать заново» данные возвращаются с Диска', async () => {
    const drive = makeDrive();
    const device = await makeDevice(drive, START);
    await device.connect();
    device.sync.getState().forgetLast();
    device.app.getState().replaceData({ ...START, periods: [], goals: [] });
    await vi.advanceTimersByTimeAsync(2000);
    expect(device.app.getState().data).toEqual(START);
    expect(drive.getData()).toEqual(START);
  });
});
