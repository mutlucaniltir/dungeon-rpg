import { useStore } from '../store';
import { t as _t, type Lang } from '../lib/i18n';

type Key = Parameters<typeof _t>[1];

export function useLang() {
  const lang = useStore((s) => s.lang);
  return (key: Key, vars?: Record<string, string>) => _t(lang, key, vars);
}

export type { Lang };
