import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { enrollGuard } from '@/features/guard/api';
import { isRtl, resolveLanguage, t } from '@/shared/i18n';
import type { LanguageSetting } from '@/shared/types';
import { TabBar } from '@/features/home/TabBar';
import {
  ensureNotificationPermission,
  registerCompanyNotices,
  scheduleWeeklySummary,
  unregisterCompanyNotices,
} from '@/features/notifications/notifications';
import { useNotificationsStore } from '@/features/notifications/store';
import { readEnrollmentCode, saveEnrollmentCode, useSettingsStore } from './store';

const LANGUAGES: { value: LanguageSetting; label?: string }[] = [
  { value: 'auto' },
  { value: 'aeb-Latn', label: 'Darja (Tounsi)' },
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'العربية' },
];

export function SettingsScreen() {
  const settings = useSettingsStore();
  const language = resolveLanguage(settings.language);
  const align = isRtl(language) ? 'text-right' : 'text-left';
  const [apiBase, setApiBase] = useState(settings.apiBase);
  const [demoServer, setDemoServer] = useState(settings.demoServer);
  const [code, setCode] = useState('');
  const [enrolled, setEnrolled] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const notifications = useNotificationsStore();

  const companyNoticeMessage = (result: Awaited<ReturnType<typeof registerCompanyNotices>>) =>
    result === 'registered'
      ? t(language, 'notif_company_registered')
      : result === 'permission_denied'
        ? t(language, 'notif_permission_denied')
        : t(language, 'notif_company_unavailable');

  const toggleProtectionAlerts = async (on: boolean) => {
    if (on && !(await ensureNotificationPermission())) {
      setMessage(t(language, 'notif_permission_denied'));
      return;
    }
    notifications.setNotificationSettings({ protectionAlerts: on });
    await scheduleWeeklySummary();
  };

  const toggleCompanyNotices = async (on: boolean) => {
    notifications.setNotificationSettings({ companyNotices: on });
    if (on) setMessage(companyNoticeMessage(await registerCompanyNotices()));
    else await unregisterCompanyNotices();
  };

  useEffect(() => {
    void readEnrollmentCode().then(setEnrolled);
  }, []);

  const saveAddresses = () => {
    settings.setSettings({ apiBase: apiBase.trim().replace(/\/$/, ''), demoServer: demoServer.trim().replace(/\/$/, '') });
    setMessage(t(language, 'settings_saved'));
  };

  const join = async () => {
    try {
      const normalised = code.trim().toUpperCase();
      const answer = await enrollGuard(settings.apiBase, normalised);
      await saveEnrollmentCode(normalised);
      settings.setSettings({ organizationName: answer.organization_name, companyDomains: answer.login_domains });
      setEnrolled(normalised);
      setMessage(null);
      if (useNotificationsStore.getState().companyNotices) {
        const result = await registerCompanyNotices();
        if (result !== 'registered') setMessage(companyNoticeMessage(result));
      }
    } catch {
      setMessage(t(language, 'settings_enroll_error'));
    }
  };

  const leave = async () => {
    await unregisterCompanyNotices();
    await saveEnrollmentCode(null);
    settings.setSettings({ organizationName: null, companyDomains: [] });
    setEnrolled(null);
  };

  const field = 'rounded-xl border border-border bg-background px-4 py-3 text-base text-foreground';
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="px-4 pb-2 pt-6">
        <Text className={`font-heading-bold text-lg text-foreground ${align}`}>{t(language, 'settings')}</Text>
        <Text className={`mt-0.5 text-xs text-secondary ${align}`}>{t(language, 'home_greeting_sub')}</Text>
      </View>
      <ScrollView contentContainerClassName="gap-4 p-4 pb-12">
        <View className="rounded-2xl border border-border-subtle p-4">
          <RowTitle icon="globe" label={t(language, 'settings_language')} align={align} />
          <View className="flex-row flex-wrap gap-2">
            {LANGUAGES.map(({ value, label }) => {
              const active = settings.language === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => settings.setSettings({ language: value })}
                  className={`rounded-full px-4 py-2 ${active ? 'bg-primary' : 'bg-navy-50'}`}
                >
                  <Text className={`text-sm font-semibold ${active ? 'text-white' : 'text-primary'}`}>{label ?? t(language, 'settings_auto')}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="rounded-2xl border border-border-subtle p-4">
          <RowTitle icon="briefcase" label={t(language, 'settings_company')} align={align} />
          {enrolled ? (
            <View className="flex-row items-center justify-between rounded-xl bg-green-50 px-4 py-3">
              <Text className="text-sm font-semibold text-green-700">{settings.organizationName ?? enrolled}</Text>
              <Pressable accessibilityRole="button" onPress={leave}>
                <Text className="text-sm text-secondary underline">{t(language, 'settings_leave')}</Text>
              </Pressable>
            </View>
          ) : (
            <View className="flex-row gap-2">
              <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} placeholder="4F7A2C91B0" className={`min-w-0 flex-1 ${field}`} />
              <Pressable accessibilityRole="button" onPress={join} className="justify-center rounded-xl bg-primary px-5">
                <Text className="font-heading text-sm text-white">{t(language, 'settings_join')}</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View className="rounded-2xl border border-border-subtle p-4">
          <RowTitle icon="bell" label={t(language, 'settings_notifications')} align={align} />
          <ToggleRow
            label={t(language, 'notif_protection_label')}
            help={t(language, 'notif_protection_help')}
            value={notifications.protectionAlerts}
            onChange={toggleProtectionAlerts}
            align={align}
          />
          {enrolled ? (
            <View className="mt-4 border-t border-border-subtle pt-4">
              <ToggleRow
                label={t(language, 'notif_company_label')}
                help={t(language, 'notif_company_help')}
                value={notifications.companyNotices}
                onChange={toggleCompanyNotices}
                align={align}
              />
            </View>
          ) : null}
        </View>

        <View className="rounded-2xl border border-border-subtle p-4">
          <RowTitle icon="server" label={t(language, 'settings_api')} align={align} />
          <TextInput value={apiBase} onChangeText={setApiBase} autoCapitalize="none" autoCorrect={false} keyboardType="url" className={field} />
          <Text className={`mt-1.5 text-xs text-secondary ${align}`}>{t(language, 'settings_api_help')}</Text>
          <View className="mt-5">
            <RowTitle icon="monitor" label={t(language, 'settings_demo')} align={align} />
          </View>
          <TextInput value={demoServer} onChangeText={setDemoServer} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="http://192.168.1.20:8099" className={field} />
          <Text className={`mt-1.5 text-xs text-secondary ${align}`}>{t(language, 'settings_demo_help')}</Text>
          <Pressable accessibilityRole="button" onPress={saveAddresses} className="mt-4 items-center rounded-xl bg-primary py-3.5">
            <Text className="font-heading text-base text-white">{t(language, 'popup_save')}</Text>
          </Pressable>
        </View>

        {message ? <Text className="text-center text-sm text-secondary">{message}</Text> : null}
        <Text className={`text-xs leading-5 text-secondary ${align}`}>{t(language, 'popup_privacy')}</Text>
      </ScrollView>
      <TabBar active="settings" />
    </SafeAreaView>
  );
}

/** Section title with a tinted icon square, as in Bookili's list rows. */
function RowTitle({ icon, label, align }: { icon: keyof typeof Feather.glyphMap; label: string; align: string }) {
  return (
    <View className="mb-3 flex-row items-center gap-3">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-navy-50">
        <Feather name={icon} size={18} color="#0D2853" />
      </View>
      <Text className={`flex-1 font-heading text-base text-foreground ${align}`}>{label}</Text>
    </View>
  );
}

function ToggleRow({
  label,
  help,
  value,
  onChange,
  align,
}: {
  label: string;
  help: string;
  value: boolean;
  onChange: (on: boolean) => void;
  align: string;
}) {
  return (
    <View className="flex-row items-start gap-3">
      <View className="flex-1">
        <Text className={`text-sm font-semibold text-foreground ${align}`}>{label}</Text>
        <Text className={`mt-1 text-xs leading-5 text-secondary ${align}`}>{help}</Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#E0DED9', true: '#0D2853' }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}
