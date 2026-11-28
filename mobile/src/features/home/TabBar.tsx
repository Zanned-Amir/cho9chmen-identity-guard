import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettingsStore } from '@/features/settings/store';
import { resolveLanguage, t } from '@/shared/i18n';

type TabName = 'home' | 'settings';
const TABS: { name: TabName; href: '/' | '/settings'; icon: keyof typeof Feather.glyphMap; label: string }[] = [
  { name: 'home', href: '/', icon: 'home', label: 'tab_home' },
  { name: 'settings', href: '/settings', icon: 'settings', label: 'settings' },
];

/** Bookili-style bottom bar: white, thin top divider, the active tab marked by a dot. */
export function TabBar({ active }: { active: TabName }) {
  const insets = useSafeAreaInsets();
  const language = resolveLanguage(useSettingsStore((s) => s.language));
  return (
    <View className="flex-row border-t border-border-subtle bg-background px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 10) }}>
      {TABS.map((tab) => {
        const selected = tab.name === active;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => !selected && router.replace(tab.href)}
            className="flex-1 items-center gap-1"
          >
            <Feather name={tab.icon} size={22} color={selected ? '#0D2853' : '#A8A49B'} />
            <Text className={`text-xs ${selected ? 'font-semibold text-primary' : 'text-muted'}`}>{t(language, tab.label)}</Text>
            <View className={`h-1.5 w-1.5 rounded-full ${selected ? 'bg-accent' : 'bg-transparent'}`} />
          </Pressable>
        );
      })}
    </View>
  );
}
