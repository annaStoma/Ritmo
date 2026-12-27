import { Button } from '../../components/Button';
import { formatDate } from '../../components/formatDate';
import { formatMoney } from '../../components/formatNumber';
import { useCurrentTime } from '../../components/useToday';
import type { Session } from '../../domain/sessions';
import type { ISODate } from '../../domain/types';
import { GoalMark } from '../day/GoalMark';
import { STATE_NAMES } from '../goal/dayText';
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

function getState({ day }: Session): string {
  const target = day.entry?.movedTo?.date;
  return target ? `Перенесено на ${formatDate(target, 'd MMMM')}` : STATE_NAMES[day.state];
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
        <div>
          <h2 id="today-title">Сегодня</h2>
          <p>{formatDate(today, 'EEEE, d MMMM')}</p>
        </div>
        <Clock />
      </div>
      {sessions.length === 0 ? (
        <p className={styles.empty}>На сегодня ничего не запланировано</p>
      ) : (
        <ul>
          {sessions.map((session) => {
            const { goal, day, time } = session;
            const title =
              goal.kind === 'savings'
                ? formatMoney(day.entry?.amount ?? goal.monthlyAmount, goal.currency)
                : goal.activity;
            const action = day.entry ? 'Изменить' : 'Отметить';
            return (
              <li key={goal.id}>
                <span className={styles.time}>
                  {goal.kind === 'savings' ? 'Взнос' : (time ?? '–')}
                </span>
                <div className={styles.session}>
                  <strong>{title}</strong>
                  <GoalMark goal={goal} />
                  {day.entry && <span className={styles.state}>{getState(session)}</span>}
                </div>
                <Button
                  aria-label={`${action}: ${goal.name}, ${title}`}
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
