import { Button } from '../../components/Button';
import { formatDate } from '../../components/formatDate';
import { formatMoney } from '../../components/formatNumber';
import { useCurrentTime } from '../../components/useToday';
import type { Session } from '../../domain/sessions';
import type { ISODate } from '../../domain/types';
import { GoalMark } from '../day/GoalMark';
import { PlanList } from '../day/PlanList';
import { STATE_NAMES } from '../goal/dayText';
import { formatTime } from '../goal/scheduleText';
import styles from './TodayBlock.module.scss';

/** Отдельно, чтобы раз в минуту перерисовывались только часы. */
function Clock() {
  const time = useCurrentTime();
  return (
    <time className={styles.clock} dateTime={time}>
      {time}
    </time>
  );
}

interface TodayBlockProps {
  sessions: Session[];
  today: ISODate;
  onMark: (session: Session) => void;
}

export function TodayBlock({ sessions, today, onMark }: TodayBlockProps) {
  return (
    <section className={styles.block} aria-labelledby="today-title">
      <div className={styles.header}>
        <h2 id="today-title">Сегодня</h2>
        <p>
          {formatDate(today, 'EEEE, d MMMM')}, <Clock />
        </p>
      </div>
      {sessions.length === 0 ? (
        <p className={styles.empty}>На сегодня ничего не запланировано</p>
      ) : (
        <ul>
          {sessions.map((session) => {
            const { goal, day, time, name } = session;
            const title =
              goal.kind === 'savings'
                ? formatMoney(day.entry?.amount ?? goal.monthlyAmount, goal.currency)
                : name;
            // У нескольких занятий время своё, поэтому оно стоит рядом с каждым
            const isCombined = day.activities.length > 1;
            const action = day.entry && day.activities.every(({ mark }) => mark) ? 'Изменить' : 'Отметить';
            return (
              <li key={goal.id}>
                {!isCombined && (
                  <span className={styles.time}>
                    {goal.kind === 'savings' ? (
                      'Взнос'
                    ) : time ? (
                      formatTime(time)
                    ) : (
                      <span className={styles.unplanned}>Вне плана</span>
                    )}
                  </span>
                )}
                <div className={styles.session}>
                  {isCombined ? (
                    <PlanList items={day.activities} hasMarks />
                  ) : (
                    title && <strong>{title}</strong>
                  )}
                  <GoalMark goal={goal} isTitle={!title && !isCombined} />
                  {day.entry && !isCombined && <span className={styles.state}>{STATE_NAMES[day.state]}</span>}
                </div>
                <Button
                  aria-label={[`${action}: ${goal.name}`, title].filter(Boolean).join(', ')}
                  onClick={() => onMark(session)}
                >
                  {action}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
