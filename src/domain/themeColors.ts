import { CAMPUS_EVENTS } from '../data/events.js';
import { QUEST_PACKAGES } from '../data/questPackages.js';

export interface ThemeColors {
  color: string;
  accentColor: string;
  rgb: string;
}

export function hexToRgbString(hex: string): string {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map(c => c + c)
          .join('')
      : cleaned;
  if (full.length !== 6) return '99, 102, 241';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return '99, 102, 241';
  }
  return `${r}, ${g}, ${b}`;
}

export const DAILY_QUEST_THEME: ThemeColors = {
  color: '#059669',
  accentColor: '#34D399',
  rgb: '52, 211, 153',
};

const EVENT_THEME_PAIRS: Record<string, { color: string; accentColor: string }> = {
  '#38BDF8': { color: '#0284C7', accentColor: '#38BDF8' },
  '#F59E0B': { color: '#D97706', accentColor: '#FBBF24' },
  '#8B5CF6': { color: '#7C3AED', accentColor: '#C4B5FD' },
  '#EF4444': { color: '#DC2626', accentColor: '#FB7185' },
  '#10B981': { color: '#059669', accentColor: '#34D399' },
  '#EC4899': { color: '#DB2777', accentColor: '#F472B6' },
};

const DEFAULT_THEME: ThemeColors = {
  color: '#4F46E5',
  accentColor: '#818CF8',
  rgb: '99, 102, 241',
};

export function getQuestThemeColors(params: {
  source?: 'daily' | 'package' | 'event';
  packageId?: string;
  questId?: string;
}): ThemeColors {
  if (params.source === 'daily') {
    return DAILY_QUEST_THEME;
  }

  if (params.packageId) {
    const pkg = QUEST_PACKAGES.find(p => p.id === params.packageId);
    if (pkg) {
      return {
        color: pkg.color,
        accentColor: pkg.accentColor,
        rgb: hexToRgbString(pkg.accentColor),
      };
    }
  }

  if (params.source === 'event' && params.questId) {
    const event = CAMPUS_EVENTS.find(ev => ev.tasks.some(t => t.id === params.questId));
    if (event) {
      const pair = EVENT_THEME_PAIRS[event.accentColor];
      if (pair) {
        return {
          color: pair.color,
          accentColor: pair.accentColor,
          rgb: hexToRgbString(pair.accentColor),
        };
      }
      return {
        color: event.accentColor,
        accentColor: event.accentColor,
        rgb: hexToRgbString(event.accentColor),
      };
    }
  }

  return DEFAULT_THEME;
}

const PACKAGE_DISPLAY_LABELS: Record<string, string> = {
  'pkg-master-python': 'Master Python',
  'pkg-gym-rat': 'Gym Rat',
  'pkg-nerd-mode': 'Nerd Mode',
  'pkg-ai-hcmus-er': 'AI HCMUS-ER',
  'pkg-touch-grass': 'Touch Grass',
  'pkg-main-character-arc': 'Main Character Arc',
  'pkg-deadline-survivor': 'Deadline Survivor',
};

export function getQuestSourceLabel(params: {
  source?: 'daily' | 'package' | 'event';
  packageId?: string;
  questId?: string;
}): string | undefined {
  if (params.source === 'daily') {
    return 'Daily';
  }

  if (params.packageId) {
    if (PACKAGE_DISPLAY_LABELS[params.packageId]) {
      return PACKAGE_DISPLAY_LABELS[params.packageId];
    }
    const pkg = QUEST_PACKAGES.find(p => p.id === params.packageId);
    if (pkg) {
      return pkg.title
        .toLowerCase()
        .replace(/(^|\s|-)\S/g, match => match.toUpperCase());
    }
  }

  if (params.source === 'event' && params.questId) {
    const event = CAMPUS_EVENTS.find(ev => ev.tasks.some(t => t.id === params.questId));
    if (event) {
      return event.title;
    }
  }

  return undefined;
}
