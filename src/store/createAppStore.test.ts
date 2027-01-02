import { describe, expect, it, vi } from 'vitest';
import { makeScheduleGoal } from '../domain/testing';
import type { AppData } from '../domain/types';
import { CorruptedDataError, type DataStorage } from '../storage/DataStorage';
import { createAppStore } from './createAppStore';

const makeData = (name: string): AppData => ({
  version: 2,
  goals: [makeScheduleGoal({ name })],
  entries: [],
});

function setup(storage: Partial<DataStorage> = {}) {
  const save = vi.fn<DataStorage['save']>(storage.save ?? (() => Promise.resolve()));
  const store = createAppStore({ load: () => Promise.resolve(null), ...storage, save });
  return { store, save };
}

describe('стор', () => {
  it('без данных начинает с пустых и ничего не записывает', async () => {
    const { store, save } = setup();
    await store.getState().load();
    expect(store.getState()).toMatchObject({ loadState: { status: 'ready' }, data: { goals: [] } });
    expect(save).not.toHaveBeenCalled();
  });

  it('сохраняет изменения', async () => {
    const { store, save } = setup();
    await store.getState().load();
    store.getState().update(() => makeData('2027'));
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith(makeData('2027')));
  });

  it('не затирает повреждённые данные, пока их не заменят импортом', async () => {
    const load = () => Promise.reject(new CorruptedDataError('Ошибка', '{oops'));
    const { store, save } = setup({ load });
    await store.getState().load();
    expect(store.getState().loadState).toEqual({ status: 'corrupted', message: 'Ошибка', raw: '{oops' });

    store.getState().update(() => makeData('2027'));
    expect(store.getState().data.goals).toEqual([]);
    expect(save).not.toHaveBeenCalled();

    store.getState().replaceData(makeData('импорт'));
    expect(store.getState().loadState).toEqual({ status: 'ready' });
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith(makeData('импорт')));
  });

  it('отличает недоступное хранилище от повреждённых данных', async () => {
    const { store } = setup({ load: () => Promise.reject(new Error('нет доступа')) });
    await store.getState().load();
    expect(store.getState().loadState).toEqual({ status: 'failed' });
  });

  it('сообщает об ошибке сохранения, не теряет изменения и даёт повторить', async () => {
    let isFull = true;
    const { store, save } = setup({
      save: () => (isFull ? Promise.reject(new Error('нет места')) : Promise.resolve()),
    });
    await store.getState().load();
    store.getState().update(() => makeData('2027'));
    await vi.waitFor(() => expect(store.getState().saveFailed).toBe(true));
    expect(store.getState().data).toEqual(makeData('2027'));

    isFull = false;
    await store.getState().save();
    expect(store.getState().saveFailed).toBe(false);
    expect(save).toHaveBeenLastCalledWith(makeData('2027'));
  });

  it('подхватывает изменения из другой вкладки, но не выбрасывает свои несохранённые', async () => {
    let stored = makeData('первое');
    let isFull = false;
    let notify = () => {};
    const { store } = setup({
      load: () => Promise.resolve(stored),
      save: () => (isFull ? Promise.reject(new Error('нет места')) : Promise.resolve()),
      subscribe: (onChange) => {
        notify = onChange;
      },
    });
    await store.getState().load();

    stored = makeData('из другой вкладки');
    notify();
    await vi.waitFor(() => expect(store.getState().data).toEqual(stored));

    isFull = true;
    store.getState().update(() => makeData('своё'));
    stored = makeData('ещё одно');
    notify();
    await store.getState().save();
    expect(store.getState().data).toEqual(makeData('своё'));
  });

  it('сохраняет по очереди: последними записываются последние данные', async () => {
    const saved: string[] = [];
    let delay = 20;
    const { store } = setup({
      save: async (data) => {
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay = 0;
        saved.push(data.goals[0]?.name ?? '');
      },
    });
    await store.getState().load();
    store.getState().update(() => makeData('первое'));
    store.getState().update(() => makeData('второе'));
    await store.getState().save();
    expect(saved.at(-1)).toBe('второе');
  });
});
