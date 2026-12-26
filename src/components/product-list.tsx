import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/components/app-data';
import { RADIUS, useTheme } from '@/components/theme';
import { EmptyState, IconButton } from '@/components/ui';
import type { Product } from '@/lib/db';
import { compareNames, matches } from '@/lib/text';

/** The catalogue, filtered. With `onQuickAdd`, each row gets a big + and shows how many are ordered. */
export function ProductList({
  products,
  query,
  onPress,
  onQuickAdd,
  ordered,
}: {
  products: Product[] | undefined;
  query: string;
  onPress: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  ordered?: Map<number, number>;
}) {
  const theme = useTheme();
  const { t, money } = useI18n();
  if (!products) return null;
  const shown = products.filter((p) => matches(p.nameKey, query)).sort((a, b) => compareNames(a.name, b.name));
  return (
    <FlatList
      data={shown}
      extraData={ordered}
      keyExtractor={(product) => String(product.id)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        products.length === 0 ? (
          <EmptyState icon="menu-book" title={t('noProducts')} hint={t('noProductsHint')} />
        ) : (
          <EmptyState icon="search-off" title={t('noResults')} />
        )
      }
      renderItem={({ item }) => {
        const count = ordered?.get(item.id) ?? 0;
        return (
          <View style={[styles.row, { backgroundColor: theme.surface }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onPress(item)}
              style={({ pressed }) => [styles.main, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.name, { color: theme.text }]}>{item.name}</Text>
              <Text style={{ color: theme.muted, fontSize: 18 }}>{money(item.priceCents)}</Text>
            </Pressable>
            {count > 0 && <Text style={[styles.count, { color: theme.primary }]}>×{count}</Text>}
            {onQuickAdd && (
              <IconButton
                icon="add"
                kind="primary"
                label={t('addOne', { name: item.name })}
                onPress={() => onQuickAdd(item)}
              />
            )}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS, padding: 10, gap: 12 },
  main: { flex: 1, minHeight: 60, justifyContent: 'center', paddingLeft: 8, gap: 2 },
  name: { fontSize: 20, fontWeight: '700' },
  count: { fontSize: 24, fontWeight: '800' },
});
