import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useI18n, useLanguagePreference, useMutate, type LanguagePreference } from '@/components/app-data';
import { RADIUS, useTheme } from '@/components/theme';
import { Icon, Muted, Screen } from '@/components/ui';
import { setSetting } from '@/lib/db';

export default function SettingsScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const mutate = useMutate();
  const preference = useLanguagePreference();
  const languages: [LanguagePreference, string][] = [
    ['system', t('languageSystem')],
    ['en', 'English'],
    ['el', 'Ελληνικά'],
  ];
  return (
    <Screen title={t('settings')} bottomInset={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.heading, { color: theme.text }]}>{t('language')}</Text>
        <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
          {languages.map(([value, label]) => {
            const selected = preference === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => mutate((db) => setSetting(db, 'language', value))}
                style={[
                  styles.option,
                  { backgroundColor: theme.surface, borderColor: selected ? theme.primary : theme.border },
                ]}>
                <Icon
                  name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
                  color={selected ? theme.primary : theme.muted}
                />
                <Text style={[styles.optionLabel, { color: theme.text }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.heading, { color: theme.text, marginTop: 20 }]}>{t('storage')}</Text>
        <Muted>{t('storageHint')}</Muted>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  heading: { fontSize: 22, fontWeight: '800' },
  option: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: RADIUS,
    borderWidth: 2,
    paddingHorizontal: 18,
  },
  optionLabel: { fontSize: 20, fontWeight: '600', flexShrink: 1 },
});
