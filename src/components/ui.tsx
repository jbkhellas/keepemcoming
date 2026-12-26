import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useI18n } from '@/components/app-data';
import { MAX_WIDTH, RADIUS, statusColors, TOUCH, useTheme } from '@/components/theme';
import type { TableStatus } from '@/lib/db';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

/** Full-height page: header on top, scrolling content, and actions pinned within thumb reach. */
export function Screen({
  title,
  subtitle,
  back = false,
  headerRight,
  footer,
  bottomInset = true,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  back?: boolean;
  headerRight?: ReactNode;
  footer?: ReactNode;
  /** Off for the tabs, where the tab bar already covers the bottom inset. */
  bottomInset?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.background }}
      edges={bottomInset ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.fill} behavior="padding" enabled={bottomInset}>
        <View style={styles.page}>
          <View style={styles.header}>
            {back && (
              <IconButton
                icon="arrow-back"
                label={t('back')}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              />
            )}
            <View style={styles.fill}>
              <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, { color: theme.text }]}>
                {title}
              </Text>
              {typeof subtitle === 'string' ? <Muted>{subtitle}</Muted> : subtitle}
            </View>
            {headerRight}
          </View>
          <View style={styles.fill}>{children}</View>
          {footer && <View style={styles.footer}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Icon({ name, color, size = 28 }: { name: IconName; color: string; size?: number }) {
  // Icons are glyphs in a font; screen readers would otherwise try to read them out.
  return <MaterialIcons aria-hidden name={name} color={color} size={size} />;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={{ color: useTheme().muted, fontSize: 17, lineHeight: 24 }}>{children}</Text>;
}

type ButtonKind = 'primary' | 'success' | 'danger' | 'plain';

export function BigButton({
  label,
  icon,
  onPress,
  kind = 'primary',
  disabled = false,
  grow = false,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  /** Share the width equally with the neighbours in a `Row`. */
  grow?: boolean;
}) {
  const theme = useTheme();
  const [background, foreground] = {
    primary: [theme.primary, theme.onPrimary],
    success: [theme.success, theme.onSuccess],
    danger: [theme.danger, theme.onDanger],
    plain: [theme.surface, theme.text],
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, borderColor: kind === 'plain' ? theme.border : background },
        grow && styles.fill,
        { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
      ]}>
      {icon && <Icon name={icon} color={foreground} />}
      <Text style={[styles.buttonLabel, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  kind = 'plain',
}: {
  icon: IconName;
  /** Read out by screen readers. */
  label: string;
  onPress: () => void;
  kind?: 'plain' | 'primary';
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: kind === 'primary' ? theme.primary : theme.sunken,
          opacity: pressed ? 0.6 : 1,
        },
      ]}>
      <Icon name={icon} size={32} color={kind === 'primary' ? theme.onPrimary : theme.text} />
    </Pressable>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Icon name="search" color={theme.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={theme.muted}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.searchInput, { color: theme.text }]}
      />
      {value !== '' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('clearSearch')}
          onPress={() => onChangeText('')}
          style={styles.searchClear}>
          <Icon name="close" color={theme.text} />
        </Pressable>
      )}
    </View>
  );
}

export function Field({
  label,
  error,
  ...input
}: TextInputProps & { label: string; error?: string | null }) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.muted}
        {...input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.surface,
            borderColor: error ? theme.danger : focused ? theme.primary : theme.border,
          },
          input.multiline && { minHeight: 96, textAlignVertical: 'top' },
        ]}
      />
      {error && (
        <Text accessibilityRole="alert" style={{ color: theme.danger, fontSize: 17, fontWeight: '600' }}>
          {error}
        </Text>
      )}
    </View>
  );
}

export function StatusPill({ status }: { status: TableStatus }) {
  const theme = useTheme();
  const { t } = useI18n();
  const colors = statusColors(theme, status);
  const icon = ({ open: 'restaurant', paid: 'check-circle', closed: 'lock' } as const)[status];
  const label = ({ open: 'statusOpen', paid: 'statusPaid', closed: 'statusClosed' } as const)[status];
  return (
    <View style={[styles.pill, { backgroundColor: colors.background }]}>
      <Icon name={icon} size={16} color={colors.foreground} />
      <Text numberOfLines={1} style={{ flexShrink: 1, color: colors.foreground, fontSize: 15, fontWeight: '700' }}>{t(label)}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={64} color={theme.muted} />
      <Text style={[styles.emptyText, { color: theme.text, fontSize: 22, fontWeight: '700' }]}>{title}</Text>
      {hint && <Text style={[styles.emptyText, { color: theme.muted, fontSize: 17, lineHeight: 24 }]}>{hint}</Text>}
    </View>
  );
}

/** Alert.alert has tiny buttons, so dialogs are drawn here. Without `onConfirm` it is just a message. */
export function Dialog({
  visible,
  title,
  body,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  body?: string;
  confirmLabel?: string;
  onConfirm?: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.scrim, { backgroundColor: theme.scrim }]}>
        <View style={[styles.dialog, { backgroundColor: theme.background }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
          {body && <Muted>{body}</Muted>}
          {onConfirm && (
            <BigButton
              kind="danger"
              label={confirmLabel ?? t('ok')}
              onPress={() => {
                onClose();
                onConfirm();
              }}
            />
          )}
          <BigButton kind="plain" label={onConfirm ? t('cancel') : t('ok')} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, minHeight: TOUCH + 32 },
  title: { fontSize: 28, fontWeight: '800' },
  footer: { padding: 16, paddingTop: 12, gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  button: {
    minHeight: 68,
    borderRadius: RADIUS,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  buttonLabel: { fontSize: 20, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  iconButton: { width: TOUCH, height: TOUCH, borderRadius: RADIUS, alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    borderRadius: RADIUS,
    borderWidth: 2,
    paddingLeft: 16,
    marginHorizontal: 16,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    fontSize: 20,
    paddingHorizontal: 12,
    ...Platform.select({ web: { outlineStyle: 'none' } as object }),
  },
  searchClear: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 18, fontWeight: '700' },
  input: {
    minHeight: 64,
    borderRadius: RADIUS,
    borderWidth: 2,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 22,
    ...Platform.select({ web: { outlineStyle: 'none' } as object }),
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    maxWidth: '100%',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32, flexGrow: 1 },
  emptyText: { textAlign: 'center' },
  scrim: { flex: 1, justifyContent: 'center', padding: 20 },
  dialog: { borderRadius: 24, padding: 20, gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
});
