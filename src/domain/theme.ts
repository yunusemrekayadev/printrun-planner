export type Theme = 'light' | 'dark';
export const themeKey = 'printrun-planner.theme';

export function readTheme(stored: string | null | undefined): Theme | null {
  return stored === 'light' || stored === 'dark' ? stored : null;
}

export function resolveTheme(stored: string | null | undefined, systemDark: boolean): Theme {
  return readTheme(stored) ?? (systemDark ? 'dark' : 'light');
}

export function oppositeTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}
