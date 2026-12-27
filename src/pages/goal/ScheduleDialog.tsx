import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { formatRange } from '../../components/formatDate';
import { CloseIcon, PlusIcon } from '../../components/icons';
import { NameField } from '../../components/NameField';
import { plural } from '../../components/plural';
import { WhenField } from '../../components/WhenField';
import { saveGoal } from '../../domain/goals';
import { buildPlan } from '../../domain/plan';
import {
  getChangeDate,
  getCurrentRules,
  isScheduleOver,
  isValidTime,
  saveSchedule,
  type Slot,
} from '../../domain/rules';
import type { ISODate, ScheduleGoal } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import styles from './ScheduleDialog.module.scss';
import { describeRule, formatTime } from './scheduleText';
import { WeekdayPicker } from './WeekdayPicker';

const createSlot = (time = '19:00'): Slot => ({ id: createId(), weekdays: [], time });

interface ScheduleDialogProps {
  goal: ScheduleGoal;
  today: ISODate;
  onClose: () => void;
}

export function ScheduleDialog({ goal, today, onClose }: ScheduleDialogProps) {
  const entries = useAppStore((state) => state.data.entries);
  const update = useAppStore((state) => state.update);
  const formId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  const isTodayMarked = entries.some((entry) => entry.goalId === goal.id && entry.date === today);
  const changeDate = getChangeDate(today, isTodayMarked);
  const current = getCurrentRules(goal, changeDate);

  const [slots, setSlots] = useState<Slot[]>(() =>
    current.length > 0 ? current.map(({ id, name, weekdays, time }) => ({ id, name, weekdays, time })) : [createSlot()],
  );
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (isScheduleOver(goal, changeDate)) {
    return (
      <Dialog
        title={`Расписание: ${goal.name}`}
        onClose={onClose}
        footer={<Button onClick={onClose}>Закрыть</Button>}
      >
        <p>Расписание закончилось. Прошедшие дни изменить нельзя.</p>
      </Dialog>
    );
  }

  const isStarted = goal.rules.length > 0 && goal.start < changeDate;
  // Раньше у расписания могли быть свои даты, например на лето. Здесь их уже не изменить
  const replaced = goal.rules.filter((rule) => rule.to >= changeDate && !current.includes(rule));
  const rules = saveSchedule(goal, slots, changeDate, createId);
  const count = buildPlan({ ...goal, rules }, entries).size;

  /** Дни недели, занятые другими строками, и что в них стоит. */
  const getOthers = (id: string) => {
    const others = new Map<number, string[]>();
    for (const slot of slots) {
      if (slot.id === id) continue;
      for (const day of slot.weekdays) {
        others.set(day, [...(others.get(day) ?? []), slot.name?.trim() || formatTime(slot.time)]);
      }
    }
    return others;
  };

  const focusSlot = (index: number) =>
    setTimeout(() => {
      const item = listRef.current?.children[index];
      item?.scrollIntoView({ block: 'nearest' });
      item?.querySelector<HTMLElement>('input:not(:disabled)')?.focus();
    });

  const change = (id: string, patch: Partial<Slot>) =>
    setSlots(slots.map((slot) => (slot.id === id ? { ...slot, ...patch } : slot)));

  const addSlot = () => {
    setSlots([...slots, createSlot(slots.at(-1)?.time)]);
    setIsSubmitted(false);
    focusSlot(slots.length);
  };

  const removeSlot = (index: number) => {
    setSlots(slots.filter((_, other) => other !== index));
    focusSlot(Math.max(0, index - 1));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (slots.some(({ weekdays, time }) => weekdays.length === 0 || !isValidTime(time))) {
      setIsSubmitted(true);
      setTimeout(() =>
        listRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled)')
          ?.focus(),
      );
      return;
    }
    update((data) => saveGoal(data, { ...goal, rules }));
    onClose();
  };

  return (
    <Dialog
      title={`Расписание: ${goal.name}`}
      size="wide"
      fixedHeight="normal"
      onClose={onClose}
      footer={
        <>
          <p className={styles.total} role="status">
            <span>За весь срок</span>{' '}
            <strong>{plural(count, 'день', 'дня', 'дней')}</strong>
          </p>
          <Button onClick={onClose}>Отмена</Button>
          <Button variant="primary" type="submit" form={formId}>
            Сохранить
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} noValidate onSubmit={handleSubmit}>
        <ul ref={listRef} className={styles.list}>
          {slots.map(({ id, name = '', weekdays, time }, index) => (
            <li key={id}>
              <NameField
                hint="Необязательно"
                autoComplete="off"
                placeholder={index === 0 ? 'Силовая' : 'Кардио'}
                value={name}
                onChange={(next) => change(id, { name: next })}
              />
              <WeekdayPicker
                value={weekdays}
                others={getOthers(id)}
                error={isSubmitted && weekdays.length === 0 ? 'Выберите хотя бы один день' : null}
                onChange={(next) => change(id, { weekdays: next })}
              />
              <WhenField
                value={time}
                error={isSubmitted && !isValidTime(time) ? 'Введите время' : null}
                onChange={(next) => change(id, { time: next })}
              />
              {slots.length > 1 && (
                <div className={styles.remove}>
                  <Button
                    variant="quietDanger"
                    aria-label={`Удалить: ${name.trim() || (weekdays.length > 0 ? describeRule({ weekdays, time }) : 'дни не выбраны')}`}
                    onClick={() => removeSlot(index)}
                  >
                    <CloseIcon />
                    Удалить
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <div>
          <Button onClick={addSlot}>
            <PlusIcon />
            Добавить занятие
          </Button>
        </div>
        {replaced.length > 0 && (
          <div className={styles.note}>
            <p>После сохранения это расписание перестанет действовать:</p>
            <ul>
              {replaced.map((rule) => (
                <li key={rule.id}>
                  {formatRange({ start: rule.from, end: rule.to })}: {describeRule(rule)}
                </li>
              ))}
            </ul>
          </div>
        )}
        {goal.rules.length === 0 && goal.start < changeDate && changeDate <= goal.end && (
          <p className={styles.note}>
            Расписание начнёт действовать {isTodayMarked ? 'с завтрашнего' : 'с сегодняшнего'} дня.
          </p>
        )}
        {isStarted && (
          <p className={styles.note}>
            Прошедшие дни не изменятся. Новые дни и время начнут действовать{' '}
            {isTodayMarked ? 'завтра: сегодняшний день уже отмечен' : 'с сегодняшнего дня'}.
          </p>
        )}
      </form>
    </Dialog>
  );
}
