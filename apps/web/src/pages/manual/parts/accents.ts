import { alpha, type Theme } from '@mui/material/styles';
import { createContext, useContext } from 'react';

// Each topic of the manual has a colour of its own, so you can tell at a glance which one you are
// in. The first of each pair is for light mode and the second, lighter one, for dark.
const COLOURS = {
  green: ['#0D7F65', '#3FB89A'],
  blue: ['#2F6FDB', '#7AA7F5'],
  amber: ['#A35F00', '#F5B13D'],
  purple: ['#7A4FD6', '#B196F5'],
  pink: ['#B83A7B', '#F093BE'],
} as const;

export type Accent = keyof typeof COLOURS;

export const accentColour = (theme: Theme, accent: Accent) =>
  COLOURS[accent][theme.palette.mode === 'dark' ? 1 : 0];

// Words on top of the full colour. Dark mode's colours are light, so white would be hard to read.
export const onAccent = (theme: Theme) => (theme.palette.mode === 'dark' ? '#0B1110' : '#FFFFFF');

// The same colour as a wash behind text or an icon, faint enough to read on.
export const accentWash = (theme: Theme, accent: Accent) =>
  alpha(accentColour(theme, accent), theme.palette.mode === 'dark' ? 0.16 : 0.06);

// Set once for a whole topic, so its steps, cards and pictures share its colour without each one
// being told.
const AccentContext = createContext<Accent>('green');
export const AccentProvider = AccentContext.Provider;
export const useAccent = () => useContext(AccentContext);
