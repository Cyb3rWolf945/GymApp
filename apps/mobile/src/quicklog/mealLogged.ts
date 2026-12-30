import { useCallback } from 'react';
import { en } from '../copy/en';
import { deleteFoodLog } from '../food/api';
import { useToast } from '../ui';

// A meal is logged on the food screens, which may have been opened from Quick log. Quick log reads the count when it comes
// back into view, so the coach can react.
let meals = 0;
export const mealCount = (): number => meals;

/** The "meal logged" toast with Undo, for every way of logging food. `after` reloads the screen's list. */
export function useMealLogged() {
  const toast = useToast();
  return useCallback(
    (message: string, ids: readonly string[], after?: () => void) => {
      meals += 1;
      toast.show(message, 'success', {
        action: ids.length
          ? {
              label: en.quickLog.undo,
              onPress: () => {
                meals = Math.max(0, meals - 1);
                void Promise.all(ids.map((id) => deleteFoodLog(id))).then(() => after?.());
              },
            }
          : undefined,
      });
      after?.();
    },
    [toast],
  );
}
