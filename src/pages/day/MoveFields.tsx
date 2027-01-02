import { DateField } from '../../components/Field';
import { formatDate } from '../../components/formatDate';
import { WhenField } from '../../components/WhenField';
import { validateMove } from '../../domain/moves';
import type { Goal, ISODate } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { describeOtherPlans, type ItemErrors, type ItemForm } from './dayForm';

type MoveForm = Pick<ItemForm, 'moveDate' | 'moveTime'>;

interface MoveFieldsProps {
  goal: Goal;
  /** День, с которого переносят */
  date: ISODate;
  value: MoveForm;
  errors: ItemErrors;
  onChange: (patch: Partial<MoveForm>) => void;
}

/** Новая дата и время переноса. */
export function MoveFields({ goal, date: from, value, errors, onChange }: MoveFieldsProps) {
  const { goals, entries } = useAppStore((state) => state.data);
  return (
    <>
      <DateField
        label="Новая дата"
        isRequired
        min={goal.start}
        max={goal.end}
        isDisabled={(date) => date === from || validateMove(goal, entries, from, date) !== null}
        hint={
          describeOtherPlans(goals, entries, goal.id, value) ??
          (goal.kind === 'dates'
            ? `Любой свободный день до ${formatDate(goal.end, 'd MMMM yyyy')}`
            : 'Только свободные дни в пределах срока задачи')
        }
        value={value.moveDate}
        error={errors.moveDate ?? null}
        onChange={(moveDate) => onChange({ moveDate })}
      />
      {goal.kind !== 'savings' && (
        <WhenField
          value={value.moveTime}
          error={errors.moveTime}
          onChange={(moveTime) => onChange({ moveTime })}
        />
      )}
    </>
  );
}
