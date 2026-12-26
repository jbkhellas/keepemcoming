import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView } from 'react-native';

import { formatDateTime, useI18n, useQuery } from '@/components/app-data';
import { OrderLineRow, OrderTotal } from '@/components/order-lines';
import { BigButton, Dialog, Muted, Screen } from '@/components/ui';
import { useSubmit } from '@/components/use-submit';
import { getOrder, listLines, reopenOrder } from '@/lib/db';

/** A closed order, to look back at or to bring back if it was closed by mistake. */
export default function PastOrderScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const router = useRouter();
  const { t } = useI18n();
  const { submit, error, setError } = useSubmit({ 'table-open': 'reopenBlocked' });
  const data = useQuery(async (db) => ({ order: await getOrder(db, id), lines: await listLines(db, id) }), [id]);
  if (!data?.order) return null;
  const { order, lines } = data;
  return (
    <Screen
      back
      title={order.tableName}
      subtitle={t('pastOrder')}
      footer={
        <>
          <OrderTotal order={order} />
          <BigButton
            kind="plain"
            icon="lock-open"
            label={t('reopenOrder')}
            onPress={() => submit((db) => reopenOrder(db, id), () => router.back())}
          />
        </>
      }>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
        <Muted>
          {t('openedAt', { date: formatDateTime(order.openedAt) })}
          {order.closedAt !== null && `\n${t('closedAt', { date: formatDateTime(order.closedAt) })}`}
        </Muted>
        {lines.map((line) => (
          <OrderLineRow key={line.id} line={line} />
        ))}
      </ScrollView>
      <Dialog visible={error !== null} title={error ?? ''} onClose={() => setError(null)} />
    </Screen>
  );
}
