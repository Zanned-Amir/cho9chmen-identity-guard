import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSettingsStore } from '@/features/settings/store';
import { resolveLanguage, t } from '@/shared/i18n';

type FeatherName = keyof typeof Feather.glyphMap;
const SLIDES: { icon: FeatherName | 'mark'; title: string; body: string }[] = [
  { icon: 'message-square', title: 'ob1_title', body: 'ob1_body' },
  { icon: 'globe', title: 'ob2_title', body: 'ob2_body' },
  { icon: 'mark', title: 'ob3_title', body: 'ob3_body' },
];

/** First-launch walkthrough, after Bookili's: full-screen slide, dots, white pill "Next →", Skip. */
export function OnboardingScreen() {
  const languageSetting = useSettingsStore((s) => s.language);
  const setSettings = useSettingsStore((s) => s.setSettings);
  const language = resolveLanguage(languageSetting);
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  const finish = () => {
    setSettings({ onboardingDone: true });
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <SafeAreaView className="flex-1 bg-primary" edges={['top', 'bottom']}>
      <View className="flex-row justify-end px-5 pt-2">
        {!last ? (
          <Pressable accessibilityRole="button" onPress={finish} className="rounded-full bg-white/15 px-4 py-2">
            <Text className="font-heading text-sm text-white">{t(language, 'ob_skip')}</Text>
          </Pressable>
        ) : (
          <View className="h-9" />
        )}
      </View>

      <View className="flex-1 items-center justify-center px-8">
        <View className="h-56 w-56 items-center justify-center rounded-full bg-white/5">
          <View className="h-40 w-40 items-center justify-center rounded-full bg-white/10">
            {slide.icon === 'mark' ? (
              <Image source={require('../../../assets/mark-white.png')} style={{ width: 96, height: 96 }} resizeMode="contain" />
            ) : (
              <Feather name={slide.icon} size={64} color="#F58219" />
            )}
          </View>
        </View>
      </View>

      <View className="px-6 pb-6">
        <Text className="text-center font-heading-bold text-[22px] leading-7 text-white">{t(language, slide.title)}</Text>
        <Text className="mt-3 text-center text-sm leading-5 text-navy-100">{t(language, slide.body)}</Text>
        <View className="mt-8 flex-row items-center justify-center gap-1.5">
          {SLIDES.map((s, i) => (
            <View key={s.title} className={`h-1.5 rounded-full ${i === index ? 'w-5 bg-accent' : 'w-1.5 bg-white/40'}`} />
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => (last ? finish() : setIndex(index + 1))}
          className="mt-8 flex-row items-center justify-center gap-2 rounded-full bg-background py-4"
        >
          <Text className="font-heading text-base text-primary">{t(language, last ? 'ob_start' : 'ob_next')}</Text>
          <Feather name="arrow-right" size={18} color="#0D2853" />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
