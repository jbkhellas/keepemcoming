import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n, useQuery } from '@/components/app-data';
import { RADIUS, statusColors, TOUCH, useTheme } from '@/components/theme';
import { BigButton, EmptyState, Screen, SearchBar, StatusPill } from '@/components/ui';
import { listTables, tableStatus, type TableSummary } from '@/lib/db';
import type { StringKey } from '@/lib/strings';
import { compareNames, matches } from '@/lib/text';

type Filter = 'all' | 'open' | 'closed';
const filters: [Filter, StringKey][] = [
  ['all', 'filterAll'],
  ['open', 'filterOpen'],
  ['closed', 'filterClosed'],
];

const isOpen = (table: TableSummary) => table.orderId !== null;

export default function TablesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const tables = useQuery(listTables);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const inFilter = (table: TableSummary, which: Filter) => which === 'all' || isOpen(table) === (which === 'open');
  const found = (tables ?? []).filter((table) => matches(table.nameKey, query));
  const shown = found
    .filter((table) => inFilter(table, filter))
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || compareNames(a.name, b.name));

  return (
    <Screen
      title={t('tables')}
      bottomInset={false}
      footer={<BigButton icon="add" label={t('newTable')} onPress={() => router.push('/table-form')} />}>
      <SearchBar value={query} onChangeText={setQuery} placeholder={t('searchTables')} />
      <View style={styles.filters}>
        {filters.map(([key, label]) => {
          const selected = filter === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setFilter(key)}
              style={[styles.filter, { backgroundColor: selected ? theme.primary : theme.sunken }]}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.filterLabel, { color: selected ? theme.onPrimary : theme.text }]}>
                {t(label)} ({found.filter((table) => inFilter(table, key)).length})
              </Text>
            </Pressable>
          );
        })}
      </View>
      {tables && (
        <FlatList
          data={shown}
          keyExtractor={(table) => String(table.id)}
          numColumns={2}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.cell}>
              <TableTile
                table={item}
                onPress={() => router.push({ pathname: '/table/[id]', params: { id: item.id } })}
              />
            </View>
          )}
          ListEmptyComponent={
            tables.length === 0 ? (
              <EmptyState icon="table-restaurant" title={t('noTables')} hint={t('noTablesHint')} />
            ) : (
              <EmptyState icon="search-off" title={t('noResults')} />
            )
          }
        />
      )}
    </Screen>
  );
}

function TableTile({ table, onPress }: { table: TableSummary; onPress: () => void }) {
  const theme = useTheme();
  const { money, items } = useI18n();
  const status = tableStatus(table);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: theme.surface,
          borderColor: status === 'closed' ? theme.border : statusColors(theme, status).background,
          opacity: pressed ? 0.6 : 1,
        },
      ]}>
      <Text numberOfLines={2} style={[styles.tileName, { color: theme.text }]}>
        {table.name}
      </Text>
      <View style={{ gap: 8 }}>
        {status !== 'closed' && (
          <View>
            <Text style={[styles.tileTotal, { color: theme.text }]}>{money(table.totalCents)}</Text>
            <Text style={{ color: theme.muted, fontSize: 16 }}>{items(table.itemCount)}</Text>
          </View>
        )}
        <StatusPill status={status} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12 },
  filter: {
    flex: 1,
    minHeight: TOUCH,
    borderRadius: RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  filterLabel: { fontSize: 17, fontWeight: '700' },
  list: { padding: 10, flexGrow: 1 },
  cell: { width: '50%', padding: 6 },
  tile: {
    flexGrow: 1,
    minHeight: 164,
    borderRadius: 20,
    borderWidth: 3,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  tileName: { fontSize: 24, fontWeight: '800' },
  tileTotal: { fontSize: 22, fontWeight: '700' },
});
