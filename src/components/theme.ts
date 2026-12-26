import { useColorScheme } from 'react-native';

import type { TableStatus } from '@/lib/db';

const light = {
  background: '#EEF1F6',
  surface: '#FFFFFF',
  sunken: '#E0E5EE',
  border: '#C3CBD9',
  text: '#111827',
  muted: '#4B5563',
  primary: '#1E40AF',
  onPrimary: '#FFFFFF',
  success: '#166534',
  onSuccess: '#FFFFFF',
  danger: '#B91C1C',
  onDanger: '#FFFFFF',
  open: '#FDE68A',
  onOpen: '#713F12',
  paid: '#BBF7D0',
  onPaid: '#14532D',
  scrim: 'rgba(0,0,0,0.55)',
};

const dark: typeof light = {
  background: '#0B1020',
  surface: '#182038',
  sunken: '#26304D',
  border: '#3B4768',
  text: '#F3F4F6',
  muted: '#B4BDCF',
  primary: '#93B4FF',
  onPrimary: '#0B1020',
  success: '#4ADE80',
  onSuccess: '#052E16',
  danger: '#FCA5A5',
  onDanger: '#450A0A',
  open: '#FCD34D',
  onOpen: '#422006',
  paid: '#4ADE80',
  onPaid: '#052E16',
  scrim: 'rgba(0,0,0,0.7)',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export function statusColors(theme: Theme, status: TableStatus): { background: string; foreground: string } {
  switch (status) {
    case 'open':
      return { background: theme.open, foreground: theme.onOpen };
    case 'paid':
      return { background: theme.paid, foreground: theme.onPaid };
    case 'closed':
      return { background: theme.sunken, foreground: theme.muted };
  }
}

/** Nothing you can tap is smaller than this. Platform guidelines ask for 44–48. */
export const TOUCH = 60;
export const RADIUS = 16;
/** Keeps things readable on tablets. */
export const MAX_WIDTH = 720;
