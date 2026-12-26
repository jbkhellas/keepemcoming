import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useI18n, useQuery } from '@/components/app-data';
import { ProductList } from '@/components/product-list';
import { BigButton, Screen, SearchBar } from '@/components/ui';
import { listProducts } from '@/lib/db';

export default function ProductsScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const products = useQuery(listProducts);
  const [query, setQuery] = useState('');
  return (
    <Screen
      title={t('products')}
      bottomInset={false}
      footer={
        <BigButton
          icon="add"
          label={t('newProduct')}
          onPress={() => router.push({ pathname: '/product-form', params: { name: query.trim() } })}
        />
      }>
      <SearchBar value={query} onChangeText={setQuery} placeholder={t('searchProducts')} />
      <ProductList
        products={products}
        query={query}
        onPress={(product) => router.push({ pathname: '/product-form', params: { id: product.id } })}
      />
    </Screen>
  );
}
