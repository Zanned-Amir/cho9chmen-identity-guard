import Feather from '@expo/vector-icons/Feather';
import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { weekKey } from '@/features/notifications/notifications';
import { useNotificationsStore } from '@/features/notifications/store';
import { useSettingsHydrated, useSettingsStore } from '@/features/settings/store';
import { TabBar } from './TabBar';
import { normaliseUrl } from '@/shared/domain';
import { isRtl, resolveLanguage, t } from '@/shared/i18n';

type FeatherName = keyof typeof Feather.glyphMap;

/** Layout inspired by the Bookili home (greeting, status card, round quick actions, cards, chips), in Cho9chmen's brand. */
export function HomeScreen() {
  const hydrated = useSettingsHydrated();
  const { language: languageSetting, organizationName, onboardingDone, apiBase } = useSettingsStore();
  const week = useNotificationsStore((s) => s.weeks[weekKey()]);
  // Reachability only: when the service is down, unknown credential pages get a warning, never silence.
  const { data: online } = useQuery({
    queryKey: ['service-health', apiBase],
    queryFn: async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5_000);
      try {
        return (await fetch(`${apiBase}/health`, { signal: controller.signal })).ok;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
      }
    },
    refetchInterval: 60_000,
  });
  const offline = online === false;
  const language = resolveLanguage(languageSetting);
  const align = isRtl(language) ? 'text-right' : 'text-left';
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // First launch: show the walkthrough once (after the navigator has mounted).
  useEffect(() => {
    if (hydrated && !onboardingDone) router.push('/onboarding');
  }, [hydrated, onboardingDone]);

  const open = (value: string) => {
    const url = normaliseUrl(value);
    if (!url) return setError(t(language, 'invalid_link'));
    setError(null);
    router.push({ pathname: '/browse', params: { url } });
  };

  const pasteAndOpen = async () => {
    const text = await Clipboard.getStringAsync();
    if (!normaliseUrl(text)) return setError(t(language, 'paste_empty'));
    setLink(text);
    open(text);
  };

  const quickActions: { icon: FeatherName; label: string; onPress: () => void }[] = [
    { icon: 'clipboard', label: t(language, 'quick_paste'), onPress: () => void pasteAndOpen() },
    { icon: 'link', label: t(language, 'home_open'), onPress: () => input.current?.focus() },
    { icon: 'help-circle', label: t(language, 'home_how'), onPress: () => router.push('/onboarding') },
    { icon: 'briefcase', label: t(language, 'settings_company'), onPress: () => router.replace('/settings') },
  ];
  const howCards: { icon: FeatherName; title: string; body: string }[] = [
    { icon: 'message-square', title: t(language, 'how_card1'), body: t(language, 'home_step1') },
    { icon: 'globe', title: t(language, 'how_card2'), body: t(language, 'home_step2') },
    { icon: 'shield', title: t(language, 'how_card3'), body: t(language, 'home_step3') },
  ];
  const protects: { icon: FeatherName; key: string }[] = [
    { icon: 'lock', key: 'chip_password' },
    { icon: 'hash', key: 'chip_code' },
    { icon: 'credit-card', key: 'chip_card' },
    { icon: 'user', key: 'chip_cin' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView contentContainerClassName="pb-10 pt-6">
          {/* Greeting + round navy button */}
          <View className="flex-row items-start gap-3 px-4">
            <View className="flex-1 gap-0.5">
              <Text className={`font-heading-bold text-lg text-foreground ${align}`}>{t(language, 'home_greeting')}</Text>
              <Text className={`text-xs text-secondary ${align}`}>{t(language, 'home_greeting_sub')}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(language, 'settings')}
              onPress={() => router.replace('/settings')}
              className="h-[42px] w-[42px] items-center justify-center rounded-full bg-primary"
            >
              <Feather name="settings" size={20} color="#FFFFFF" />
            </Pressable>
          </View>

          {/* Protection status card */}
          <View className="mx-4 mt-6 overflow-hidden rounded-3xl bg-primary px-5 pb-5 pt-6">
            <View className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/5" />
            <View className="flex-row items-center gap-2 self-center rounded-full bg-white/10 px-3 py-1">
              <View className={`h-2 w-2 rounded-full ${offline ? 'bg-warning' : 'bg-success'}`} />
              <Text className="text-xs font-semibold text-white">
                {organizationName ? t(language, 'popup_status_company', { company: organizationName }) : t(language, 'popup_status_active')}
              </Text>
            </View>
            <Text className="mt-3 text-center font-heading-bold text-2xl text-white">{t(language, 'home_title')}</Text>
            <Text className="mt-1.5 text-center text-sm leading-5 text-navy-100">{t(language, 'status_body')}</Text>
            {offline ? (
              <View className="mt-3 flex-row items-center gap-2 rounded-xl bg-amber-50 px-3 py-2">
                <Feather name="wifi-off" size={14} color="#B97A12" />
                <Text className="flex-1 text-xs text-amber-700">{t(language, 'status_offline')}</Text>
              </View>
            ) : null}
            <TextInput
              ref={input}
              value={link}
              onChangeText={setLink}
              onSubmitEditing={() => open(link)}
              placeholder={t(language, 'home_open_placeholder')}
              placeholderTextColor="#8EA6CC"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              className="mt-5 rounded-full border border-white/30 px-5 py-3 text-base text-white"
            />
            <Pressable accessibilityRole="button" onPress={() => open(link)} className="mt-3 flex-row items-center justify-center gap-2 rounded-full bg-accent py-3.5">
              <Text className="font-heading text-base text-white">{t(language, 'home_open')}</Text>
              <Feather name="arrow-right" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
          {error ? <Text className="mx-4 mt-2 text-center text-sm text-red-700">{error}</Text> : null}

          {/* This week, counted on the phone only (blocks and warnings, no addresses) */}
          {week && week.blocks + week.warnings > 0 ? (
            <View className="mx-4 mt-6">
              <Text className={`font-heading-bold text-base text-foreground ${align}`}>{t(language, 'week_title')}</Text>
              <View className="mt-3 flex-row gap-3">
                <View className="flex-1 rounded-2xl bg-red-50 p-4">
                  <Text className="font-heading-bold text-2xl text-red-700">{week.blocks}</Text>
                  <Text className="mt-0.5 text-xs font-semibold text-red-700">{t(language, 'week_blocked')}</Text>
                </View>
                <View className="flex-1 rounded-2xl bg-amber-50 p-4">
                  <Text className="font-heading-bold text-2xl text-amber-700">{week.warnings}</Text>
                  <Text className="mt-0.5 text-xs font-semibold text-amber-700">{t(language, 'week_warned')}</Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* Quick actions: round tinted icons */}
          <Text className={`mt-8 px-4 font-heading-bold text-base text-foreground ${align}`}>{t(language, 'quick_title')}</Text>
          <View className="mt-5 flex-row gap-4 px-4">
            {quickActions.map((a) => (
              <Pressable key={a.label} accessibilityRole="button" onPress={a.onPress} className="flex-1 items-center gap-2">
                <View className="h-16 w-16 items-center justify-center rounded-full bg-navy-50">
                  <Feather name={a.icon} size={26} color="#0D2853" />
                </View>
                <Text numberOfLines={2} className="text-center text-xs font-semibold text-primary">
                  {a.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* How it works: horizontal cards */}
          <Text className={`mt-8 px-4 font-heading-bold text-base text-foreground ${align}`}>{t(language, 'home_how')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="mt-5 gap-2 px-4">
            {howCards.map((c, i) => (
              <View key={c.title} className="w-[196px]">
                <View className={`h-[120px] items-center justify-center rounded-lg ${i === 2 ? 'bg-red-50' : 'bg-navy-50'}`}>
                  <Feather name={c.icon} size={42} color={i === 2 ? '#B42D31' : '#0D2853'} />
                  <View className="absolute left-3 top-3 h-7 w-7 items-center justify-center rounded-full bg-background">
                    <Text className="text-xs font-semibold text-primary">{i + 1}</Text>
                  </View>
                </View>
                <Text className={`mt-3 font-heading-bold text-base text-foreground ${align}`}>{c.title}</Text>
                <Text className={`mt-1 text-sm leading-5 text-secondary ${align}`}>{c.body}</Text>
              </View>
            ))}
          </ScrollView>

          {/* What it protects: chips */}
          <Text className={`mt-8 px-4 font-heading-bold text-base text-foreground ${align}`}>{t(language, 'protects_title')}</Text>
          <View className="mt-5 flex-row flex-wrap gap-2 px-4">
            {protects.map((p, i) => (
              <View key={p.key} className={`flex-row items-center gap-2 rounded-full px-3 py-2 ${i === 0 ? 'bg-primary' : 'bg-navy-50'}`}>
                <Feather name={p.icon} size={16} color={i === 0 ? '#FFFFFF' : '#0D2853'} />
                <Text className={`text-sm font-semibold ${i === 0 ? 'text-white' : 'text-primary'}`}>{t(language, p.key)}</Text>
              </View>
            ))}
          </View>

          <Text className={`mt-8 px-4 text-xs leading-5 text-secondary ${align}`}>{t(language, 'home_limit')}</Text>
          <Text className={`mt-1 px-4 text-xs leading-5 text-secondary ${align}`}>{t(language, 'popup_privacy')}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
      <TabBar active="home" />
    </SafeAreaView>
  );
}
