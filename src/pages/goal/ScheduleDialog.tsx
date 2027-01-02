import { Checkbox } from '@mantine/core';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { DateField } from '../../components/Field';
import { formatRange } from '../../components/formatDate';
import { CloseIcon, PlusIcon } from '../../components/icons';
import { NameField } from '../../components/NameField';
import { plural } from '../../components/plural';
import { WhenField } from '../../components/WhenField';
import { saveGoal } from '../../domain/goals';
import { buildPlan } from '../../domain/plan';
import {
  addSlotDates,
  getCurrentRules,
  getEditStart,
  getFreeRanges,
  getSlotDatesError,
  groupSlots,
  isPastEdit,
  isScheduleOver,
  isValidTime,
  removeSlotDates,
  ungroupSlots,
  type Slot,
  type SlotDatesError,
  type SlotGroup,
} from '../../domain/rules';
import { changeSchedule } from '../../domain/schedule';
import type { ISODate, ScheduleGoal } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import styles from './ScheduleDialog.module.scss';
import { describeRule, formatDates, formatTime } from './scheduleText';
import { WeekdayPicker } from './WeekdayPicker';

const DATES_ERRORS: Record<SlotDatesError, { field: 'from' | 'to'; text: string }> = {
  badFrom: { field: 'from', text: 'Проверьте дату' },
  badTo: { field: 'to', text: 'Проверьте дату' },
  endBeforeStart: { field: 'to', text: 'Конец раньше начала' },
  noDays: { field: 'to', text: 'В эти даты нет выбранных дней' },
};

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

  const range = { start: getEditStart(goal, today), end: goal.end };

  const createGroup = (time = '19:00'): SlotGroup => {
    const id = createId();
    return { id, name: '', slots: [{ id, weekdays: [], time, from: range.start, to: range.end }] };
  };

  const [groups, setGroups] = useState<SlotGroup[]>(() => {
    const current = getCurrentRules(goal, today);
    if (current.length === 0) return [createGroup()];
    return groupSlots(
      current.map(({ id, name, weekdays, time, from, to, isDefault }) => ({
        id,
        name,
        weekdays,
        time,
        from,
        to,
        isDefault,
      })),
    );
  });
  /** Раскрытый срок. Остальные, если их у занятия несколько, свёрнуты в строку */
  const [openId, setOpenId] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (isScheduleOver(goal, today)) {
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

  const isStarted = goal.rules.length > 0 && goal.start < today;
  // Замены на часть срока из старых данных. Здесь их уже не изменить
  const replaced = goal.rules.filter((rule) => rule.type === 'override' && rule.to >= today);
  const slots = ungroupSlots(groups, range);
  const { goal: changed, isFromTomorrow } = changeSchedule(goal, groups, entries, today, createId);
  const count = buildPlan(changed, entries).size;

  /** Дни недели, занятые другими сроками в те же даты, и что в них стоит. */
  const getOthers = (id: string) => {
    const own = slots.filter((slot) => slot.id === id);
    const others = new Map<number, string[]>();
    // У срока «для всех остальных дат» здесь несколько строк, а считать его нужно один раз
    const shared = new Map(
      slots
        .filter((slot) => slot.id !== id && own.some(({ from, to }) => slot.from <= to && from <= slot.to))
        .map((slot) => [slot.id, slot]),
    );
    for (const slot of shared.values()) {
      for (const day of slot.weekdays) {
        others.set(day, [...(others.get(day) ?? []), slot.name?.trim() || formatTime(slot.time)]);
      }
    }
    return others;
  };

  const getDatesError = (slot: Slot) => (slot.isDefault ? null : getSlotDatesError(slot, goal));

  const hasError = (slot: Slot) =>
    slot.weekdays.length === 0 || !isValidTime(slot.time) || getDatesError(slot) !== null;

  const isNameless = ({ name }: SlotGroup) => !name.trim();

  /** Переходит к занятию или к его сроку. */
  const focusItem = (id: string, field = 'input:not(:disabled)') =>
    setTimeout(() => {
      const item = listRef.current?.querySelector(`[data-item="${id}"]`);
      item?.scrollIntoView({ block: 'nearest' });
      item?.querySelector<HTMLElement>(field)?.focus();
    });

  const changeGroup = (id: string, patch: Partial<SlotGroup>) =>
    setGroups(groups.map((group) => (group.id === id ? { ...group, ...patch } : group)));

  const changeSlot = (group: SlotGroup, id: string, patch: Partial<Slot>) =>
    changeGroup(group.id, {
      slots: group.slots.map((slot) => (slot.id === id ? { ...slot, ...patch } : slot)),
    });

  /** Такой срок у занятия один, поэтому у остальных отметка снимается. */
  const setDefault = (group: SlotGroup, id: string, isDefault: boolean) =>
    changeGroup(group.id, {
      slots: group.slots.map((slot) => ({ ...slot, isDefault: isDefault && slot.id === id })),
    });

  const addGroup = () => {
    const group = createGroup(groups.at(-1)?.slots.at(-1)?.time);
    setGroups([...groups, group]);
    setIsSubmitted(false);
    focusItem(group.id);
  };

  const removeGroup = (index: number) => {
    const rest = groups.filter((_, other) => other !== index);
    setGroups(rest);
    const next = rest[Math.max(0, index - 1)];
    if (next) focusItem(next.id);
  };

  const addDates = (group: SlotGroup) => {
    const id = createId();
    changeGroup(group.id, { slots: addSlotDates(group.slots, id, range) });
    setOpenId(id);
    setIsSubmitted(false);
    // Даты уже подставлены, а у поля даты сразу открылся бы календарь
    focusItem(`dates-${id}`, 'fieldset input[type="checkbox"]');
  };

  const removeDates = (group: SlotGroup, id: string) => {
    changeGroup(group.id, { slots: removeSlotDates(group.slots, id) });
    focusItem(group.id);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const wrong = groups.flatMap((group) => group.slots).filter(hasError);
    if (wrong.length > 0 || groups.some(isNameless)) {
      if (wrong.length > 0 && !wrong.some(({ id }) => id === openId)) setOpenId(wrong[0]?.id ?? null);
      setIsSubmitted(true);
      setTimeout(() =>
        listRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled)')
          ?.focus(),
      );
      return;
    }
    update((data) => {
      const result = changeSchedule(goal, groups, data.entries, today, createId);
      return saveGoal({ ...data, entries: result.entries }, result.goal);
    });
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
          <Button onClick={addGroup}>
            <PlusIcon />
            Добавить занятие
          </Button>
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
          {groups.map((group, groupIndex) => (
            <li key={group.id} data-item={group.id}>
              <NameField
                isRequired
                autoComplete="off"
                placeholder="Укажите название"
                value={group.name}
                error={isSubmitted && isNameless(group) ? 'Введите название' : undefined}
                onChange={(name) => changeGroup(group.id, { name })}
              />
              <div className={styles.slots}>
                {group.slots.map((slot) => {
                  const { id, weekdays, time, from, to, isDefault = false } = slot;
                  const isSingle = group.slots.length === 1;
                  const isOpen = isSingle || id === openId;
                  const code = getDatesError(slot);
                  // Про порядок дат говорим сразу, про остальное после попытки сохранить
                  const datesError =
                    code && (isSubmitted || code === 'endBeforeStart') ? DATES_ERRORS[code] : null;
                  const title = isDefault
                    ? 'Все остальные даты'
                    : from && from <= to
                      ? formatDates({ start: from, end: to })
                      : 'Даты не выбраны';
                  const isWrong = isSubmitted && hasError(slot);
                  const free = isDefault ? getFreeRanges(group, range) : [];
                  return (
                    <div
                      key={id}
                      className={isSingle ? undefined : styles.slot}
                      data-item={`dates-${id}`}
                      role="group"
                      aria-label={title}
                    >
                      {!isSingle && (
                        <div className={styles.slotHeader}>
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setOpenId(isOpen ? null : id)}
                          >
                            <span className={styles.summary}>
                              <strong>{title}</strong>
                              <span className={isWrong ? styles.wrong : undefined}>
                                {isWrong
                                  ? 'Заполните этот срок'
                                  : weekdays.length > 0
                                    ? describeRule({ weekdays, time })
                                    : 'Дни не выбраны'}
                              </span>
                            </span>
                          </button>
                          <Button
                            variant="quietDanger"
                            aria-label={`Убрать срок: ${title}`}
                            onClick={() => removeDates(group, id)}
                          >
                            <CloseIcon />
                          </Button>
                        </div>
                      )}
                      {isOpen && (
                        <div className={styles.fields}>
                          {(!isSingle || isDefault) && (
                            <Checkbox
                              label="Применить это расписание ко всем остальным датам"
                              description={
                                !isDefault
                                  ? 'К тем, для которых вы не указали другие дни. Без галочки они останутся пустыми'
                                  : free.length > 0
                                    ? `Сейчас это ${free.map(formatDates).join(', ')}`
                                    : 'Сейчас таких дат нет: для всех указаны другие дни'
                              }
                              checked={isDefault}
                              onChange={(event) =>
                                setDefault(group, id, event.currentTarget.checked)
                              }
                            />
                          )}
                          {!isDefault && (
                            <div className={styles.dates}>
                              <DateField
                                label="С какого дня"
                                isRequired
                                value={from}
                                min={goal.start}
                                max={goal.end}
                                error={datesError?.field === 'from' ? datesError.text : null}
                                onChange={(next) => changeSlot(group, id, { from: next })}
                              />
                              <DateField
                                label="По какой день"
                                isRequired
                                value={to}
                                min={goal.start}
                                max={goal.end}
                                error={datesError?.field === 'to' ? datesError.text : null}
                                onChange={(next) => changeSlot(group, id, { to: next })}
                              />
                            </div>
                          )}
                          {!isDefault && !code && isPastEdit(goal, slot, range.start) && (
                            <p className={styles.note}>
                              Выбраны прошедшие даты: в них расписание тоже изменится.
                              Отметки останутся.
                            </p>
                          )}
                          <WeekdayPicker
                            value={weekdays}
                            others={getOthers(id)}
                            error={
                              isSubmitted && weekdays.length === 0
                                ? 'Выберите хотя бы один день'
                                : null
                            }
                            onChange={(next) => changeSlot(group, id, { weekdays: next })}
                          />
                          <WhenField
                            value={time}
                            error={isSubmitted && !isValidTime(time) ? 'Введите время' : null}
                            onChange={(next) => changeSlot(group, id, { time: next })}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className={styles.actions}>
                <Button onClick={() => addDates(group)}>
                  <PlusIcon />
                  Другие дни на другие даты
                </Button>
                {groups.length > 1 && (
                  <Button
                    variant="quietDanger"
                    aria-label={`Удалить занятие: ${group.name.trim() || `без названия, ${groupIndex + 1}`}`}
                    onClick={() => removeGroup(groupIndex)}
                  >
                    <CloseIcon />
                    Удалить занятие
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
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
        {goal.rules.length === 0 && goal.start < today && today <= goal.end && (
          <p className={styles.note}>
            Расписание начнёт действовать с сегодняшнего дня.
          </p>
        )}
        {isStarted && (
          <p className={styles.note}>
            {isFromTomorrow
              ? 'Изменения начнутся завтра: сегодня уже отмечено занятие, которого в новом расписании нет. '
              : 'Изменения действуют с сегодняшнего дня. '}
            Прошедшие дни останутся как были, если не выбрать для них дату начала.
          </p>
        )}
      </form>
    </Dialog>
  );
}
