import { useLocales } from 'expo-localization';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import * as store from '@/lib/db';
import { formatMoney } from '@/lib/money';
import { translate, type Language, type StringKey } from '@/lib/strings';

export type LanguagePreference = Language | 'system';

interface AppData {
  db: store.Database;
  /** Goes up after every write, which makes every `useQuery` read again. */
  version: number;
  mutate: <T>(task: (db: store.Database) => Promise<T>) => Promise<T>;
  language: Language;
  languagePreference: LanguagePreference;
}

const AppDataContext = createContext<AppData | null>(null);

function useAppData(): AppData {
  const value = use(AppDataContext);
  if (!value) throw new Error('AppDataProvider is missing');
  return value;
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext() as store.Database;
  const deviceLanguage = useLocales()[0]?.languageCode;
  const [version, setVersion] = useState(0);
  const [preference, setPreference] = useState<LanguagePreference | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    store.getSetting(db, 'language').then(
      (value) => setPreference(value === 'en' || value === 'el' ? value : 'system'),
      () => setPreference('system'),
    );
  }, [db, version]);

  // Writes run strictly one after the other: all of them share one connection,
  // so two quick taps must not end up inside each other's transaction.
  const mutate = useCallback<AppData['mutate']>(
    (task) => {
      const run = queue.current.then(() => task(db));
      queue.current = run.catch(() => {});
      return run.finally(() => setVersion((v) => v + 1));
    },
    [db],
  );

  const language: Language =
    preference === 'en' || preference === 'el' ? preference : deviceLanguage === 'el' ? 'el' : 'en';

  const value = useMemo(
    () => ({ db, version, mutate, language, languagePreference: preference ?? 'system' }),
    [db, version, mutate, language, preference],
  );

  if (preference === null) return null;
  return <AppDataContext value={value}>{children}</AppDataContext>;
}

/** Reads from the database now and after every write. Undefined until the first read is done. */
export function useQuery<T>(read: (db: store.Database) => Promise<T>, deps: readonly unknown[] = []): T | undefined {
  const { db, version } = useAppData();
  const [result, setResult] = useState<{ value: T }>();
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    let current = true;
    read(db).then(
      (value) => current && setResult({ value }),
      (reason) => current && setError(reason ?? new Error('Read failed')),
    );
    return () => {
      current = false;
    };
    // `read` is a new function on every render; `deps` says what it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, ...deps]);

  if (error) throw error;
  return result?.value;
}

export function useMutate() {
  return useAppData().mutate;
}

export function useLanguagePreference() {
  return useAppData().languagePreference;
}

export function useI18n() {
  const { language } = useAppData();
  return useMemo(
    () => ({
      language,
      t: (key: StringKey, params?: Record<string, string | number>) => translate(language, key, params),
      money: (cents: number) => formatMoney(cents, language),
      items: (n: number) => translate(language, n === 1 ? 'itemOne' : 'itemOther', { n }),
    }),
    [language],
  );
}

/** Day first with a 24-hour clock, which suits both languages. */
export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()} ${two(date.getHours())}:${two(date.getMinutes())}`;
}
