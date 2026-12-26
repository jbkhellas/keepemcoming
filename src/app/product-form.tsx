import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { useI18n, useQuery } from '@/components/app-data';
import { BigButton, Dialog, Field, Screen } from '@/components/ui';
import { useSubmit } from '@/components/use-submit';
import { createProduct, deleteProduct, getProduct, updateProduct, type Product } from '@/lib/db';
import { parsePrice, priceToInput } from '@/lib/money';
import { searchKey } from '@/lib/text';

/** Adds a product to the catalogue, or edits the one given by `id`. */
export default function ProductFormScreen() {
  const { id, name } = useLocalSearchParams<{ id?: string; name?: string }>();
  const product = useQuery(async (db) => (id ? await getProduct(db, Number(id)) : null), [id]);
  if (product === undefined) return null;
  return <ProductForm product={product} initialName={name ?? ''} />;
}

function ProductForm({ product, initialName }: { product: Product | null; initialName: string }) {
  const router = useRouter();
  const { t, language } = useI18n();
  const [name, setName] = useState(product?.name ?? initialName);
  const [price, setPrice] = useState(product ? priceToInput(product.priceCents, language) : '');
  const [priceError, setPriceError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const { submit, error, setError } = useSubmit({ duplicate: 'productExists' });

  const save = () => {
    const cents = parsePrice(price);
    const hasName = searchKey(name) !== '';
    setError(hasName ? null : t('nameRequired'));
    setPriceError(cents === null ? t('priceInvalid') : null);
    if (cents === null || !hasName) return;
    submit(
      (db) => (product ? updateProduct(db, product.id, name, cents) : createProduct(db, name, cents)),
      () => router.back(),
    );
  };

  return (
    <Screen
      back
      title={t(product ? 'editProduct' : 'newProduct')}
      footer={<BigButton icon="check" label={t('save')} onPress={save} />}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 24 }}>
        <Field
          label={t('productName')}
          placeholder={t('productNamePlaceholder')}
          value={name}
          onChangeText={setName}
          error={error}
          maxLength={80}
          autoFocus={!product && !initialName}
        />
        <Field
          label={t('price')}
          placeholder={priceToInput(0, language)}
          value={price}
          onChangeText={setPrice}
          error={priceError}
          keyboardType="decimal-pad"
          selectTextOnFocus
        />
        {product && (
          <BigButton
            kind="plain"
            icon="delete-outline"
            label={t('deleteProduct')}
            onPress={() => setConfirming(true)}
          />
        )}
      </ScrollView>
      {product && (
        <Dialog
          visible={confirming}
          title={t('deleteProductQuestion', { name: product.name })}
          body={t('deleteProductBody')}
          confirmLabel={t('delete')}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            submit(
              (db) => deleteProduct(db, product.id),
              () => router.back(),
            )
          }
        />
      )}
    </Screen>
  );
}
