import { useState, type CSSProperties, type ReactNode } from 'react';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { getGoalColors } from './goalColors';
import styles from './GuideDialog.module.scss';
import { CloudIcon, HeartIcon } from './icons';

const LESSONS = [
  { time: '10:00', name: 'Чтение', days: 'каждый день' },
  { time: '18:00', name: 'Репетитор', days: 'вт, чт' },
  { time: '12:00', name: 'Орфография', days: 'сб' },
];

const MARKS = [
  { label: 'Плохо', tone: 'red' },
  { label: 'Средне', tone: 'orange' },
  { label: 'Хорошо', tone: 'lime' },
  { label: 'Отлично', tone: 'green' },
];

/** Оценки двух недель в календаре. null: день ещё впереди */
const DAYS = ['good', 'fine', 'good', 'medium', 'good', 'fine', 'good', 'fine', 'good', 'good', null, null, null, null];

const TaskName = () => (
  <p className={styles.task}>
    <span className={styles.mark} />
    Выучить английский
  </p>
);

const STEPS: { title: string; text: string; picture: ReactNode }[] = [
  {
    title: 'Создайте задачу',
    text: 'Это ваша большая цель. Например, «Выучить английский». Укажите название, срок и цвет.',
    picture: (
      <div className={styles.card}>
        <TaskName />
        <p className={styles.fact}>
          <span>Срок</span>1 января – 31 декабря
        </p>
        <p className={styles.fact}>
          <span>Важность</span>Высокая
        </p>
      </div>
    ),
  },
  {
    title: 'Разделите её на маленькие шаги',
    text: 'По частям идти к цели проще. Добавьте в расписание занятия и выберите для каждого свои дни и время.',
    picture: (
      <div className={styles.card}>
        <TaskName />
        <ul>
          {LESSONS.map(({ time, name, days }) => (
            <li key={name}>
              <span className={styles.time}>{time}</span>
              <strong>{name}</strong>
              <span className={styles.days}>{days}</span>
            </li>
          ))}
        </ul>
      </div>
    ),
  },
  {
    title: 'Отмечайте, как прошло',
    text: 'Дела на сегодня собраны на странице «Задачи», а вся неделя видна на странице «Неделя». Сделали – поставьте оценку.',
    picture: (
      <div className={styles.card}>
        <p className={styles.lesson}>
          <span className={styles.time}>18:00</span>
          <strong>Репетитор</strong>
        </p>
        <div className={styles.marks}>
          {MARKS.map(({ label, tone }) => (
            <span
              key={label}
              className={tone === 'green' ? styles.chosen : undefined}
              style={{ '--tone': `var(--color-tone-${tone})` } as CSSProperties}
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    title: 'Смотрите, как растёт прогресс',
    text: 'В календаре задачи видно, что сделано и что впереди. Ещё можно записывать дела на нужные даты и копить деньги.',
    picture: (
      <div className={styles.card}>
        <TaskName />
        <div className={styles.calendar}>
          {DAYS.map((mark, index) => (
            <span key={index} className={mark ? styles.done : undefined}>
              {index + 1}
              {mark && (
                <i style={{ color: `var(--heart-${mark})` }}>
                  <HeartIcon />
                </i>
              )}
            </span>
          ))}
        </div>
        <div className={styles.progress}>
          <span />
        </div>
      </div>
    ),
  },
  {
    title: 'Сохраните задачи на Google Диск',
    text: 'Без входа задачи есть только в этом браузере: если очистить его данные, они пропадут. Войдите через Google, и задачи сохранятся на вашем Диске и появятся на других устройствах.',
    picture: (
      <div className={styles.card}>
        <p className={styles.task}>
          <span className={styles.cloud}>
            <CloudIcon />
          </span>
          Google Диск
        </p>
        <ul>
          {['Компьютер', 'Телефон'].map((device) => (
            <li key={device}>
              <strong>{device}</strong>
              <span className={styles.days}>те же задачи</span>
            </li>
          ))}
        </ul>
      </div>
    ),
  },
];

/** Знакомство с приложением по шагам. */
export function GuideDialog({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const isLast = index === STEPS.length - 1;
  if (!step) return null;

  return (
    <Dialog
      title="Как пользоваться Ritmo"
      fixedHeight="normal"
      onClose={onClose}
      footer={
        <>
          {!isLast && (
            <div className={styles.skip}>
              <Button variant="quiet" onClick={onClose}>
                Пропустить
              </Button>
            </div>
          )}
          {index > 0 && <Button onClick={() => setIndex(index - 1)}>Назад</Button>}
          <Button variant="primary" onClick={isLast ? onClose : () => setIndex(index + 1)}>
            {isLast ? 'Начать' : 'Далее'}
          </Button>
        </>
      }
    >
      <div className={styles.step} style={getGoalColors('green')}>
        <div key={index} className={styles.picture} aria-hidden="true">
          {step.picture}
        </div>
        <div className={styles.text} aria-live="polite">
          <p className={styles.count}>
            Шаг {index + 1} из {STEPS.length}
          </p>
          <h3>{step.title}</h3>
          <p>{step.text}</p>
        </div>
        <div className={styles.dots} aria-hidden="true">
          {STEPS.map(({ title }, item) => (
            <span key={title} className={item === index ? styles.active : undefined} />
          ))}
        </div>
      </div>
    </Dialog>
  );
}
