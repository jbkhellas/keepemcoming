import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useI18n, useMutate, useQuery } from '@/components/app-data';
import { ProductList } from '@/components/product-list';
import { BigButton, Screen, SearchBar } from '@/components/ui';
import { addLine, getOpenOrder, listLines, listProducts } from '@/lib/db';

/** Pick from the catalogue: + adds one right away, tapping the name allows notes and quantity. */
export default function AddProductScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const router = useRouter();
  const mutate = useMutate();
  const { t, items, money } = useI18n();
  const [query, setQuery] = useState('');
  const products = useQuery(listProducts);
  const data = useQuery(
    async (db) => {
      const order = await getOpenOrder(db, id);
      return order && { order, lines: await listLines(db, order.id) };
    },
    [id],
  );
  if (!data) return null;

  const { order, lines } = data;
  const ordered = new Map<number, number>();
  for (const line of lines) {
    if (line.productId !== null) ordered.set(line.productId, (ordered.get(line.productId) ?? 0) + line.quantity);
  }
  const name = query.trim();

  return (
    <Screen
      back
      title={order.tableName}
      subtitle={`${items(order.itemCount)} · ${money(order.totalCents)}`}
      footer={
        <BigButton
          icon="add"
          label={name ? t('newProductNamed', { name }) : t('newProduct')}
          onPress={() => router.push({ pathname: '/table/[id]/item', params: { id, name } })}
        />
      }>
      <SearchBar value={query} onChangeText={setQuery} placeholder={t('searchProducts')} />
      <ProductList
        products={products}
        query={query}
        ordered={ordered}
        onPress={(product) =>
          router.push({ pathname: '/table/[id]/item', params: { id, productId: product.id } })
        }
        onQuickAdd={(product) =>
          mutate((db) =>
            addLine(db, order.id, { name: product.name, priceCents: product.priceCents, quantity: 1, notes: '' }),
          )
        }
      />
    </Screen>
  );
}
