import { ConfirmDialog } from '../../components/ConfirmDialog';
import { plural } from '../../components/plural';
import { removeGoal } from '../../domain/goals';
import type { Goal } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';

interface DeleteGoalDialogProps {
  goal: Goal;
  onClose: () => void;
  onDeleted?: (() => void) | undefined;
}

export function DeleteGoalDialog({ goal, onClose, onDeleted }: DeleteGoalDialogProps) {
  const entries = useAppStore((state) => state.data.entries);
  const update = useAppStore((state) => state.update);
  const entryCount = entries.filter((entry) => entry.goalId === goal.id).length;
  return (
    <ConfirmDialog
      title={`Удалить задачу «${goal.name}»?`}
      confirmLabel="Удалить"
      onConfirm={() => {
        update((data) => removeGoal(data, goal.id));
        onDeleted?.();
      }}
      onClose={onClose}
    >
      <p>
        {entryCount > 0 &&
          `Вместе с ней удалится всё, что вы отметили: ${plural(entryCount, 'отметка', 'отметки', 'отметок')}. `}
        Отменить удаление нельзя.
      </p>
    </ConfirmDialog>
  );
}
