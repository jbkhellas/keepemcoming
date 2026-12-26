import { useRef, useState } from 'react';

import { useI18n, useMutate } from '@/components/app-data';
import { RuleError, type Database } from '@/lib/db';
import type { StringKey } from '@/lib/strings';

/**
 * Runs a write for a form or button. A second tap while the first is still
 * running, or after it succeeded, is ignored, so nothing is saved twice.
 */
export function useSubmit(ruleMessages: Partial<Record<RuleError['code'], StringKey>> = {}) {
  const mutate = useMutate();
  const { t } = useI18n();
  const busy = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function submit<T>(task: (db: Database) => Promise<T>, onDone: (result: T) => void) {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    try {
      onDone(await mutate(task));
    } catch (reason) {
      busy.current = false;
      const key = reason instanceof RuleError ? ruleMessages[reason.code] : undefined;
      if (!key) console.error(reason);
      setError(t(key ?? 'somethingWrong'));
    }
  }

  return { submit, error, setError };
}
