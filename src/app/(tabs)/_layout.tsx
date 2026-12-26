import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/components/app-data';
import { useTheme } from '@/components/theme';
import { Icon, type IconName } from '@/components/ui';

export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} color={color as string} size={32} />,
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.background },
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.muted,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: 15, fontWeight: '700' },
        tabBarIconStyle: { height: 34 },
        tabBarStyle: {
          height: 80 + insets.bottom,
          paddingTop: 8,
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
        },
      }}>
      <Tabs.Screen name="index" options={tab(t('tables'), 'table-restaurant')} />
      <Tabs.Screen name="products" options={tab(t('products'), 'menu-book')} />
      <Tabs.Screen name="settings" options={tab(t('settings'), 'settings')} />
    </Tabs>
  );
}
