import { Checkbox } from '@mantine/core';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { formatDate } from '../../components/formatDate';
import { formatMoney } from '../../components/formatNumber';
import { getGoalColors } from '../../components/goalColors';
import { guardEdit } from '../../components/useSyncWarning';
import { markDays } from '../../domain/entries';
import type { Session } from '../../domain/sessions';
import { useAppStore } from '../../store/useAppStore';
import { GoalMark } from '../day/GoalMark';
import styles from './UnmarkedBlock.module.scss';

const VISIBLE_COUNT = 5;

const getKey = ({ goal, day }: Session) => `${goal.id} ${day.date}`;

const getTitle = ({ goal, name }: Session) =>
  goal.kind === 'savings'
    ? `Взнос ${formatMoney(goal.monthlyAmount, goal.currency)}`
    : name;

interface UnmarkedBlockProps {
  sessions: Session[];
  onMark: (session: Session) => void;
  /** После групповой отметки: строки с фокусом могло не стать */
  onMarked: () => void;
}

export function UnmarkedBlock({ sessions, onMark, onMarked }: UnmarkedBlockProps) {
  const update = useAppStore((state) => state.update);
  const [isExpanded, setIsExpanded] = useState(false);
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());

  const visible = isExpanded ? sessions : sessions.slice(0, VISIBLE_COUNT);
  // День могли отметить через окно, тогда в checked остался лишний ключ
  const selected = visible.filter((session) => checked.has(getKey(session)));

  // «Не учитывать» относится ко всему дню и стёрло бы готовые отметки и переносы
  const hasPartlyMarked = selected.some(({ day }) => day.entry);

  const toggle = (key: string) => {
    const next = new Set(checked);
    if (!next.delete(key)) next.add(key);
    setChecked(next);
  };

  const isAllSelected = selected.length === sessions.length;

  /** Раскрывает список, чтобы не отметить то, чего не видно. */
  const toggleAll = () => {
    setIsExpanded(true);
    setChecked(new Set(isAllSelected ? [] : sessions.map(getKey)));
  };

  const markSelected = guardEdit((status: 'missed' | 'excused') => {
    const days = selected.map(({ goal, day }) => ({
      goalId: goal.id,
      date: day.date,
      ...(day.entry && {
        pending: day.activities.flatMap(({ id, name, time, mark }) =>
          id && time && !mark ? [{ id, name, time }] : [],
        ),
      }),
    }));
    update((data) => markDays(data, days, status, createId));
    setChecked(new Set());
    onMarked();
  });

  return (
    <section className={styles.block} aria-labelledby="unmarked-title">
      <div className={styles.header}>
        <h2 id="unmarked-title">Не забудьте отметить</h2>
        <p>Пока день не отмечен, он считается несделанным</p>
      </div>
      <div className={styles.actions} role="group" aria-label="Отметить выбранные дни">
        <label className={styles.all}>
          <Checkbox checked={isAllSelected} onChange={toggleAll} />
          Выбрать все
        </label>
        <span role="status">
          Выбрано: {selected.length}
          {hasPartlyMarked && '. «Не учитывать» нельзя: часть занятий уже отмечена или перенесена'}
        </span>
        <Button isSmall disabled={selected.length === 0} onClick={() => markSelected('missed')}>
          Не было
        </Button>
        <Button
          isSmall
          disabled={selected.length === 0 || hasPartlyMarked}
          onClick={() => markSelected('excused')}
        >
          Не учитывать
        </Button>
      </div>
      <ul>
        {visible.map((session) => {
          const key = getKey(session);
          const title = getTitle(session);
          return (
            <li key={key} style={getGoalColors(session.goal.color)}>
              <label className={styles.row}>
                <Checkbox
                  className={styles.check}
                  checked={checked.has(key)}
                  onChange={() => toggle(key)}
                />
                <span className={styles.date}>{formatDate(session.day.date, 'd MMMM, EEEEEE')}</span>
                <span className={styles.session}>
                  <GoalMark goal={session.goal} isTitle />
                  {title && <span className={styles.name}>{title}</span>}
                </span>
              </label>
              <Button
                isSmall
                variant="accent"
                aria-label={`Отметить: ${[session.goal.name, session.name, formatDate(session.day.date, 'd MMMM')].filter(Boolean).join(', ')}`}
                onClick={() => onMark(session)}
              >
                Отметить
              </Button>
            </li>
          );
        })}
      </ul>
      {visible.length < sessions.length && (
        <div className={styles.more}>
          <Button variant="quiet" onClick={() => setIsExpanded(true)}>
            Показать все {sessions.length}
          </Button>
        </div>
      )}
    </section>
  );
}
