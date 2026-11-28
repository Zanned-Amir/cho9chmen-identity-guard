import { Pressable, Text, View } from 'react-native';
import { t } from '@/shared/i18n';
import type { GuardLanguage } from '@/shared/types';

export type DomainStatus = 'official' | 'unknown' | 'checking' | 'warn' | 'block';

const STATUS_STYLE: Record<DomainStatus, { chip: string; text: string; key: string }> = {
  official: { chip: 'bg-green-50', text: 'text-green-700', key: 'domain_official' },
  unknown: { chip: 'bg-subtle', text: 'text-secondary', key: 'domain_unknown' },
  checking: { chip: 'bg-amber-50', text: 'text-amber-700', key: 'domain_checking' },
  warn: { chip: 'bg-amber-50', text: 'text-amber-700', key: 'domain_warn' },
  block: { chip: 'bg-red-50', text: 'text-red-700', key: 'domain_blocked' },
};

/** The real domain, always visible: the one thing a perfect clone can't fake. */
export function DomainBar({
  language,
  domain,
  status,
  onBack,
}: {
  language: GuardLanguage;
  domain: string;
  status: DomainStatus;
  onBack: () => void;
}) {
  const s = STATUS_STYLE[status];
  return (
    <View className="flex-row items-center gap-3 border-b border-border-subtle bg-background px-3 py-2.5">
      <Pressable accessibilityRole="button" accessibilityLabel={t(language, 'back')} onPress={onBack} className="px-2 py-1">
        <Text className="text-2xl text-primary">‹</Text>
      </Pressable>
      <View className="flex-1">
        <Text numberOfLines={1} className={`font-heading text-base ${status === 'block' ? 'text-red-700' : 'text-foreground'}`}>
          {domain}
        </Text>
      </View>
      <View className={`rounded-full px-2.5 py-1 ${s.chip}`}>
        <Text className={`text-xs font-semibold ${s.text}`}>{t(language, s.key)}</Text>
      </View>
    </View>
  );
}
