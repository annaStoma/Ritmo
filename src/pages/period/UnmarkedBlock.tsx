import { useState } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { formatDate } from '../../components/formatDate';
import { formatMoney } from '../../components/formatNumber';
import { markDays } from '../../domain/entries';
import type { Session } from '../../domain/sessions';
import { useAppStore } from '../../store/useAppStore';
import { GoalMark } from '../day/GoalMark';
import styles from './UnmarkedBlock.module.scss';

const VISIBLE_COUNT = 5;

const getKey = ({ goal, day }: Session) => `${goal.id} ${day.date}`;

const getTitle = ({ goal }: Session) =>
  goal.kind === 'savings'
    ? `Взнос ${formatMoney(goal.monthlyAmount, goal.currency)}`
    : goal.activity;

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

  const markSelected = (status: 'missed' | 'excused') => {
    const days = selected.map(({ goal, day }) => ({ goalId: goal.id, date: day.date }));
    update((data) => markDays(data, days, status, createId));
    setChecked(new Set());
    onMarked();
  };

  return (
    <section className={styles.block} aria-labelledby="unmarked-title">
      <div className={styles.header}>
        <h2 id="unmarked-title">Не забудьте отметить</h2>
        <p>Эти дни не входят в статистику, пока вы их не отметите</p>
      </div>
      <div className={styles.actions} role="group" aria-label="Отметить выбранные дни">
        <label className={styles.all}>
          <input type="checkbox" checked={isAllSelected} onChange={toggleAll} />
          Выбрать все
        </label>
        <span role="status">Выбрано: {selected.length}</span>
        <Button disabled={selected.length === 0} onClick={() => markSelected('missed')}>
          Пропущено
        </Button>
        <Button disabled={selected.length === 0} onClick={() => markSelected('excused')}>
          Не учитывать
        </Button>
      </div>
      <ul>
        {visible.map((session) => {
          const key = getKey(session);
          const title = getTitle(session);
          return (
            <li key={key}>
              <label className={styles.row}>
                <input type="checkbox" checked={checked.has(key)} onChange={() => toggle(key)} />
                <span className={styles.date}>{formatDate(session.day.date, 'd MMMM, EEEEEE')}</span>
                <span className={styles.session}>
                  <strong>{title}</strong>
                  <GoalMark goal={session.goal} />
                </span>
              </label>
              <Button
                aria-label={`Отметить: ${session.goal.name}, ${formatDate(session.day.date, 'd MMMM')}`}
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
