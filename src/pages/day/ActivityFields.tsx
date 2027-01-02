import type { ReactNode } from 'react';
import { Button } from '../../components/Button';
import { TextAreaField } from '../../components/Field';
import { formatDate } from '../../components/formatDate';
import { OptionGroup } from '../../components/OptionGroup';
import type { Activity } from '../../domain/plan';
import type { EntryStatus } from '../../domain/types';
import { formatTime } from '../goal/scheduleText';
import styles from './ActivityFields.module.scss';
import type { ItemErrors, ItemForm } from './dayForm';
import { ALL_MARKS, getMarkOptions } from './marks';

interface ActivityFieldsProps {
  activity: Activity;
  value: ItemForm;
  errors: ItemErrors;
  /** Что можно выбрать в этот день */
  statuses: EntryStatus[];
  /** Перенесённое занятие уже отметили на новом дне */
  isLocked: boolean;
  onChange: (patch: Partial<ItemForm>) => void;
  /** Поля переноса */
  children: ReactNode;
}

/** Одно из нескольких занятий дня: оценка, перенос или «Не учитывать» и свой комментарий. */
export function ActivityFields({
  activity: { name = 'Без названия', time },
  value: { choice, moveDate, comment },
  errors,
  statuses,
  isLocked,
  onChange,
  children,
}: ActivityFieldsProps) {
  const options = [
    ...(statuses.includes('done') ? getMarkOptions(ALL_MARKS) : []),
    ...(statuses.includes('moved') ? [{ value: 'moved' as const, label: 'Перенести' }] : []),
    ...(statuses.includes('excused') ? [{ value: 'excused' as const, label: 'Не учитывать' }] : []),
  ];
  return (
    <section className={styles.activity} aria-label={name}>
      <div className={styles.header}>
        <span className={styles.time}>{formatTime(time)}</span>
        <h3>{name}</h3>
        {choice && !isLocked && (
          <Button
            variant="quiet"
            aria-label={`Сбросить: ${name}`}
            onClick={() => onChange({ choice: null, moveDate: '', moveTime: time, comment: '' })}
          >
            Сбросить
          </Button>
        )}
      </div>
      {isLocked ? (
        <p className={styles.note}>
          Перенесено на {formatDate(moveDate, 'd MMMM')}, и тот день уже отмечен. Чтобы изменить
          перенос, сначала удалите отметку там.
        </p>
      ) : (
        <>
          <OptionGroup
            isLabelHidden
            label={`${name}, ${formatTime(time)}`}
            options={options}
            value={choice}
            error={errors.choice}
            onChange={(next) => onChange({ choice: next })}
          />
          {choice === 'moved' && children}
          {choice === 'excused' && (
            <p className={styles.note}>Не повлияет ни на прогресс, ни на прогноз.</p>
          )}
          {choice && (
            <TextAreaField
              label="Комментарий"
              value={comment}
              onChange={(next) => onChange({ comment: next })}
            />
          )}
        </>
      )}
    </section>
  );
}
