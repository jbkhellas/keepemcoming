import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useI18n, useQuery } from '@/components/app-data';
import { useTheme } from '@/components/theme';
import { BigButton, Field, IconButton, Muted, Screen } from '@/components/ui';
import { useSubmit } from '@/components/use-submit';
import { addLine, getLine, getOpenOrder, getProduct, updateLine } from '@/lib/db';
import { parsePrice, priceToInput } from '@/lib/money';
import { searchKey } from '@/lib/text';

/**
 * Name, price, quantity and notes for one product on an order. Three ways in:
 * `lineId` edits something already ordered, `productId` starts from the
 * catalogue, and `name` (possibly empty) enters something new.
 */
export default function ItemScreen() {
  const params = useLocalSearchParams<{ id: string; lineId?: string; productId?: string; name?: string }>();
  const data = useQuery(
    async (db) => ({
      order: await getOpenOrder(db, Number(params.id)),
      line: params.lineId ? await getLine(db, Number(params.lineId)) : null,
      product: params.productId ? await getProduct(db, Number(params.productId)) : null,
    }),
    [params.id, params.lineId, params.productId],
  );
  if (!data?.order) return null;
  const { order, line, product } = data;
  return (
    <ItemForm
      orderId={order.id}
      lineId={line?.id ?? null}
      nameLocked={line !== null || product !== null}
      initial={{
        name: line?.name ?? product?.name ?? params.name ?? '',
        priceCents: line?.priceCents ?? product?.priceCents ?? null,
        quantity: line?.quantity ?? 1,
        notes: line?.notes ?? '',
      }}
    />
  );
}

function ItemForm({
  orderId,
  lineId,
  nameLocked,
  initial,
}: {
  orderId: number;
  lineId: number | null;
  nameLocked: boolean;
  initial: { name: string; priceCents: number | null; quantity: number; notes: string };
}) {
  const theme = useTheme();
  const router = useRouter();
  const { t, language } = useI18n();
  const [name, setName] = useState(initial.name);
  const [price, setPrice] = useState(
    initial.priceCents === null ? '' : priceToInput(initial.priceCents, language),
  );
  const [quantity, setQuantity] = useState(initial.quantity);
  const [notes, setNotes] = useState(initial.notes);
  const [priceError, setPriceError] = useState<string | null>(null);
  const { submit, error, setError } = useSubmit();

  const save = () => {
    const priceCents = parsePrice(price);
    const hasName = searchKey(name) !== '';
    setError(hasName ? null : t('nameRequired'));
    setPriceError(priceCents === null ? t('priceInvalid') : null);
    if (priceCents === null || !hasName) return;
    submit(
      (db) =>
        lineId === null
          ? addLine(db, orderId, { name, priceCents, quantity, notes })
          : updateLine(db, lineId, { priceCents, quantity, notes }),
      () => router.back(),
    );
  };

  return (
    <Screen
      back
      title={nameLocked ? initial.name : t('newProduct')}
      footer={<BigButton icon="check" label={t(lineId === null ? 'addToOrder' : 'save')} onPress={save} />}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {!nameLocked && (
          <Field
            label={t('productName')}
            placeholder={t('productNamePlaceholder')}
            value={name}
            onChangeText={setName}
            error={error}
            maxLength={80}
            autoFocus={!initial.name}
          />
        )}
        <View style={styles.numbers}>
          <View style={{ flex: 1 }}>
            <Field
              label={t('price')}
              placeholder={priceToInput(0, language)}
              value={price}
              onChangeText={setPrice}
              error={priceError ?? (nameLocked ? error : null)}
              keyboardType="decimal-pad"
              selectTextOnFocus
              autoFocus={!nameLocked && initial.name !== ''}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text style={[styles.label, { color: theme.text }]}>{t('quantity')}</Text>
            <View style={styles.stepper}>
              <IconButton
                icon="remove"
                label={t('decrease')}
                onPress={() => setQuantity((n) => Math.max(1, n - 1))}
              />
              <Text style={[styles.quantity, { color: theme.text }]}>{quantity}</Text>
              <IconButton icon="add" label={t('increase')} onPress={() => setQuantity((n) => n + 1)} />
            </View>
          </View>
        </View>
        <Field
          label={t('notes')}
          placeholder={t('notesPlaceholder')}
          value={notes}
          onChangeText={setNotes}
          maxLength={300}
          multiline
        />
        <Muted>{t('savedToCatalogue')}</Muted>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 24 },
  numbers: { flexDirection: 'row', gap: 16 },
  label: { fontSize: 18, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 64 },
  quantity: { fontSize: 28, fontWeight: '800', minWidth: 48, textAlign: 'center' },
});
