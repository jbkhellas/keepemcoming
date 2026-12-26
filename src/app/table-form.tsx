import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { useI18n, useQuery } from '@/components/app-data';
import { BigButton, Dialog, Field, Screen } from '@/components/ui';
import { useSubmit } from '@/components/use-submit';
import { createTable, deleteTable, getTable, renameTable } from '@/lib/db';
import { searchKey } from '@/lib/text';

/** Creates a table, or edits the one given by `id`. */
export default function TableFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const table = useQuery(async (db) => (id ? await getTable(db, Number(id)) : null), [id]);
  if (table === undefined) return null;
  return <TableForm table={table} />;
}

function TableForm({ table }: { table: { id: number; name: string } | null }) {
  const router = useRouter();
  const { t } = useI18n();
  const [name, setName] = useState(table?.name ?? '');
  const [confirming, setConfirming] = useState(false);
  const { submit, error, setError } = useSubmit({ duplicate: 'tableExists', 'table-open': 'deleteTableOpen' });

  const save = () => {
    if (!searchKey(name)) return setError(t('nameRequired'));
    if (table) submit((db) => renameTable(db, table.id, name), () => router.back());
    else
      submit(
        (db) => createTable(db, name),
        (id) => router.replace({ pathname: '/table/[id]', params: { id } }),
      );
  };

  return (
    <Screen
      back
      title={t(table ? 'editTable' : 'newTable')}
      footer={<BigButton icon="check" label={t(table ? 'save' : 'createTable')} onPress={save} />}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 24 }}>
        <Field
          label={t('tableName')}
          placeholder={t('tableNamePlaceholder')}
          value={name}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          error={error}
          maxLength={60}
          autoFocus={!table}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={save}
        />
        {table && (
          <BigButton kind="plain" icon="delete-outline" label={t('deleteTable')} onPress={() => setConfirming(true)} />
        )}
      </ScrollView>
      {table && (
        <Dialog
          visible={confirming}
          title={t('deleteTableQuestion', { name: table.name })}
          body={t('deleteTableBody')}
          confirmLabel={t('delete')}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            submit(
              (db) => deleteTable(db, table.id),
              () => router.dismissTo('/'),
            )
          }
        />
      )}
    </Screen>
  );
}
