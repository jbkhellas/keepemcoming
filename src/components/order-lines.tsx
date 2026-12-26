import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/components/app-data';
import { RADIUS, useTheme } from '@/components/theme';
import { IconButton } from '@/components/ui';
import type { Order, OrderLine } from '@/lib/db';

/** One product of an order. Read-only unless the callbacks are given. */
export function OrderLineRow({
  line,
  editable,
}: {
  line: OrderLine;
  editable?: { onPress: () => void; onIncrease: () => void; onDecrease: () => void };
}) {
  const theme = useTheme();
  const { t, money } = useI18n();
  return (
    <View style={[styles.line, { backgroundColor: theme.surface }]}>
      <Pressable
        accessibilityRole={editable ? 'button' : undefined}
        disabled={!editable}
        onPress={editable?.onPress}
        style={({ pressed }) => [styles.lineTop, { opacity: pressed ? 0.6 : 1 }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.name, { color: theme.text }]}>
            {!editable && `${line.quantity} × `}
            {line.name}
          </Text>
          {line.notes !== '' && <Text style={[styles.notes, { color: theme.text }]}>{line.notes}</Text>}
          {line.quantity > 1 && <Text style={{ color: theme.muted, fontSize: 17 }}>{money(line.priceCents)}</Text>}
        </View>
        <Text style={[styles.price, { color: theme.text }]}>{money(line.priceCents * line.quantity)}</Text>
      </Pressable>
      {editable && (
        <View style={styles.stepper}>
          <IconButton
            icon={line.quantity === 1 ? 'delete-outline' : 'remove'}
            label={line.quantity === 1 ? t('remove') : t('decrease')}
            onPress={editable.onDecrease}
          />
          <Text style={[styles.quantity, { color: theme.text }]}>{line.quantity}</Text>
          <IconButton icon="add" label={t('increase')} onPress={editable.onIncrease} />
        </View>
      )}
    </View>
  );
}

export function OrderTotal({ order }: { order: Order }) {
  const theme = useTheme();
  const { t, money } = useI18n();
  // Only interesting when something was ordered (or removed) after paying.
  const paid = order.paidCents !== null && order.paidCents !== order.totalCents ? order.paidCents : null;
  const big = [styles.total, { color: theme.text }];
  const small = { color: theme.muted, fontSize: 18 };
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.totalRow}>
        <Text style={paid === null ? big : small}>{t('total')}</Text>
        <Text style={paid === null ? big : small}>{money(order.totalCents)}</Text>
      </View>
      {paid !== null && (
        <>
          <View style={styles.totalRow}>
            <Text style={small}>{t('alreadyPaid')}</Text>
            <Text style={small}>{money(paid)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={big}>{t('remaining')}</Text>
            <Text style={big}>{money(Math.max(0, order.totalCents - paid))}</Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { borderRadius: RADIUS, padding: 14, gap: 10 },
  lineTop: { flexDirection: 'row', gap: 12, minHeight: 48 },
  name: { fontSize: 21, fontWeight: '700' },
  notes: { fontSize: 18, fontStyle: 'italic' },
  price: { fontSize: 21, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  quantity: { fontSize: 26, fontWeight: '800', minWidth: 52, textAlign: 'center' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  total: { fontSize: 28, fontWeight: '800' },
});
