import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatDateTime, useI18n, useMutate, useQuery } from '@/components/app-data';
import { OrderLineRow, OrderTotal } from '@/components/order-lines';
import { RADIUS, useTheme } from '@/components/theme';
import { BigButton, Dialog, EmptyState, Icon, IconButton, Muted, Row, Screen, StatusPill } from '@/components/ui';
import {
  changeQuantity,
  closeOrder,
  getOpenOrder,
  getTable,
  listLines,
  listPastOrders,
  markPaid,
  openTable,
  orderStatus,
  removeLine,
  undoPaid,
  type Order,
  type OrderLine,
} from '@/lib/db';

export default function TableScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const router = useRouter();
  const { t } = useI18n();
  const data = useQuery(
    async (db) => {
      const order = await getOpenOrder(db, id);
      return {
        table: await getTable(db, id),
        order,
        lines: order ? await listLines(db, order.id) : [],
        past: order ? [] : await listPastOrders(db, id),
      };
    },
    [id],
  );
  if (!data?.table) return null;

  const { table, order, lines, past } = data;
  const status = order ? orderStatus(order) : 'closed';
  const header = {
    title: table.name,
    subtitle: <StatusPill status={status} />,
    headerRight: (
      <IconButton
        icon="edit"
        label={t('editTable')}
        onPress={() => router.push({ pathname: '/table-form', params: { id } })}
      />
    ),
  };
  return order ? (
    <OpenTable header={header} order={order} lines={lines} />
  ) : (
    <ClosedTable header={header} tableId={id} past={past} />
  );
}

type Header = Pick<Parameters<typeof Screen>[0], 'title' | 'subtitle' | 'headerRight'>;

function OpenTable({ header, order, lines }: { header: Header; order: Order; lines: OrderLine[] }) {
  const router = useRouter();
  const mutate = useMutate();
  const { t } = useI18n();
  const [removing, setRemoving] = useState<OrderLine | null>(null);
  const paid = orderStatus(order) === 'paid';

  const add = () => router.push({ pathname: '/table/[id]/add', params: { id: order.tableId } });
  const close = async () => {
    await mutate((db) => closeOrder(db, order.id));
    router.dismissTo('/');
  };

  return (
    <Screen
      back
      {...header}
      footer={
        <>
          {lines.length > 0 && <OrderTotal order={order} />}
          {lines.length === 0 ? (
            <>
              <BigButton icon="add" label={t('addProduct')} onPress={add} />
              <BigButton kind="plain" icon="lock" label={t('closeTable')} onPress={close} />
            </>
          ) : paid ? (
            <>
              <BigButton icon="lock" label={t('closeTable')} onPress={close} />
              <Row>
                <BigButton
                  grow
                  kind="plain"
                  label={t('undoPaid')}
                  onPress={() => mutate((db) => undoPaid(db, order.id))}
                />
                <BigButton grow kind="plain" icon="add" label={t('addMore')} onPress={add} />
              </Row>
            </>
          ) : (
            <Row>
              <BigButton grow icon="add" label={t('addMore')} onPress={add} />
              <BigButton
                grow
                kind="success"
                label={t('markPaid')}
                onPress={() => mutate((db) => markPaid(db, order.id))}
              />
            </Row>
          )}
        </>
      }>
      <FlatList
        data={lines}
        keyExtractor={(line) => String(line.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="receipt-long" title={t('emptyOrder')} hint={t('emptyOrderHint')} />}
        renderItem={({ item }) => (
          <OrderLineRow
            line={item}
            // A paid order is settled; undo the payment first to change it.
            editable={
              paid
                ? undefined
                : {
                    onPress: () =>
                      router.push({
                        pathname: '/table/[id]/item',
                        params: { id: order.tableId, lineId: item.id },
                      }),
                    onIncrease: () => mutate((db) => changeQuantity(db, item.id, 1)),
                    onDecrease: () =>
                      item.quantity === 1 ? setRemoving(item) : mutate((db) => changeQuantity(db, item.id, -1)),
                  }
            }
          />
        )}
      />
      <Dialog
        visible={removing !== null}
        title={t('removeItemQuestion', { name: removing?.name ?? '' })}
        body={t('removeItemBody')}
        confirmLabel={t('remove')}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && mutate((db) => removeLine(db, removing.id))}
      />
    </Screen>
  );
}

function ClosedTable({ header, tableId, past }: { header: Header; tableId: number; past: Order[] }) {
  const theme = useTheme();
  const router = useRouter();
  const mutate = useMutate();
  const { t, money, items } = useI18n();
  return (
    <Screen
      back
      {...header}
      footer={
        <BigButton icon="lock-open" label={t('openTable')} onPress={() => mutate((db) => openTable(db, tableId))} />
      }>
      <ScrollView contentContainerStyle={styles.list}>
        {past.length === 0 ? (
          <EmptyState icon="lock" title={t('tableClosed')} hint={t('tableClosedHint')} />
        ) : (
          <>
            <Text style={[styles.heading, { color: theme.text }]}>{t('pastOrders')}</Text>
            {past.map((order) => (
              <Pressable
                key={order.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/order/[id]', params: { id: order.id } })}
                style={({ pressed }) => [
                  styles.past,
                  { backgroundColor: theme.surface, opacity: pressed ? 0.6 : 1 },
                ]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.pastDate, { color: theme.text }]}>{formatDateTime(order.closedAt!)}</Text>
                  <Muted>{items(order.itemCount)}</Muted>
                </View>
                <Text style={[styles.pastTotal, { color: theme.text }]}>{money(order.totalCents)}</Text>
                <Icon name="chevron-right" color={theme.muted} />
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10, flexGrow: 1 },
  heading: { fontSize: 22, fontWeight: '800' },
  past: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: RADIUS, padding: 16, minHeight: 76 },
  pastDate: { fontSize: 19, fontWeight: '700' },
  pastTotal: { fontSize: 21, fontWeight: '700' },
});
