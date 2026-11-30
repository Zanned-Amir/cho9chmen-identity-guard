import Feather from '@expo/vector-icons/Feather';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getGuardSettings, getGuardStats, getMyMemberCode, getNotificationFeed, logout } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { formatNotification, formatWhen, type Tone } from '@/features/notifications/format';
import { unregisterThisPhone } from '@/features/notifications/push';

const TONE: Record<Tone, { box: string; icon: keyof typeof Feather.glyphMap; color: string; label: string }> = {
  block: { box: 'bg-red-50', icon: 'shield-off', color: '#B42D31', label: 'Bloquée' },
  warn: { box: 'bg-amber-50', icon: 'alert-triangle', color: '#B97A12', label: 'Avertissement' },
  info: { box: 'bg-navy-50', icon: 'bell', color: '#0D2853', label: 'Info' },
};

/** The member's protection at a glance, their personal code, and their alerts (also sent as push notifications). */
export function HomeScreen() {
  const queryClient = useQueryClient();
  const organization = useSession((s) => s.organization);
  const signOut = useSession((s) => s.signOut);
  const [signingOut, setSigningOut] = useState(false);

  const settings = useQuery({
    queryKey: ['guard-settings', organization?.id],
    queryFn: () => getGuardSettings(organization!.id),
    enabled: organization != null,
    retry: false, // members without security rights just don't see the details
  });
  const myCode = useQuery({
    queryKey: ['my-code', organization?.id],
    queryFn: () => getMyMemberCode(organization!.id),
    enabled: organization != null,
    retry: false,
  });
  const stats = useQuery({
    queryKey: ['guard-stats', organization?.id],
    queryFn: () => getGuardStats(organization!.id),
    enabled: organization != null,
    retry: false,
  });
  const feed = useQuery({ queryKey: ['feed'], queryFn: getNotificationFeed, refetchInterval: 60_000 });
  const alerts = (feed.data ?? []).filter((n) => n.type.startsWith('guard.company_') || n.type.startsWith('guard.member_'));

  const doSignOut = async () => {
    setSigningOut(true);
    await unregisterThisPhone().catch(() => undefined);
    await logout();
    await signOut();
    queryClient.clear();
    router.replace('/login');
  };
  const confirmSignOut = () => {
    if (Platform.OS === 'web') return void doSignOut();
    Alert.alert('Se déconnecter ?', 'Vous ne recevrez plus les alertes sur ce téléphone.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => void doSignOut() },
    ]);
  };

  const mode = settings.data?.mode;
  const code = myCode.data;
  const deviceShare = code && code.max_devices > 0 ? Math.min(1, code.connected_devices / code.max_devices) : 0;

  return (
    <SafeAreaView className="flex-1 bg-primary" edges={['top']}>
      <ScrollView
        className="flex-1 bg-subtle"
        contentContainerClassName="pb-12"
        refreshControl={
          <RefreshControl
            tintColor="#FFFFFF"
            refreshing={feed.isRefetching}
            onRefresh={() => {
              void feed.refetch();
              void stats.refetch();
              void myCode.refetch();
            }}
          />
        }
      >
        {/* Header and protection status, on navy */}
        <View className="bg-primary px-5 pb-16 pt-4">
          <View className="flex-row items-center gap-3">
            <Image source={require('../../../assets/mark-white.png')} style={{ width: 36, height: 36 }} accessibilityIgnoresInvertColors />
            <View className="flex-1">
              <Text className="text-xs text-navy-100">Cho9chmen · Entreprise</Text>
              <Text className="font-heading-bold text-lg text-white" numberOfLines={1}>
                {organization?.name ?? 'Votre entreprise'}
              </Text>
            </View>
            <HeaderButton icon="repeat" label="Changer d'entreprise" onPress={() => router.replace('/select')} />
            <HeaderButton icon="log-out" label="Se déconnecter" onPress={confirmSignOut} busy={signingOut} />
          </View>

          <View className="mt-6 flex-row items-center gap-2 self-start rounded-full bg-white/10 px-3 py-1.5">
            <View className={`h-2 w-2 rounded-full ${mode === 'warn' ? 'bg-warning' : 'bg-success'}`} />
            <Text className="text-xs font-semibold text-white">Protection active</Text>
          </View>
          <Text className="mt-3 font-heading-bold text-2xl leading-8 text-white">
            {mode === 'warn'
              ? 'Les pages suspectes affichent un avertissement.'
              : mode === 'block'
                ? 'La saisie est bloquée sur les fausses pages.'
                : 'Vos pages de connexion sont surveillées.'}
          </Text>
          {settings.data?.login_domains.length ? (
            <View className="mt-4 flex-row flex-wrap gap-2">
              {settings.data.login_domains.map((d) => (
                <View key={d} className="flex-row items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                  <Feather name="lock" size={11} color="#BCCBE3" />
                  <Text className="text-xs text-white">{d}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* Personal code, overlapping the header */}
        {code ? (
          <View className="mx-5 -mt-10 rounded-3xl border border-border-subtle bg-background p-5">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <Feather name="key" size={16} color="#0D2853" />
                <Text className="text-sm font-semibold text-foreground">Votre code personnel</Text>
              </View>
              <Text className="text-xs text-secondary">
                Nouveau le {new Date(code.next_rotation_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
              </Text>
            </View>
            <Text selectable className="mt-3 font-heading-bold text-3xl tracking-widest text-primary">
              {code.code}
            </Text>
            <Text className="mt-1 text-xs text-secondary">À saisir dans l'extension Chrome Entreprise.</Text>
            <View className="mt-4 flex-row items-center justify-between">
              <Text className="text-xs font-semibold text-foreground">Navigateurs connectés</Text>
              <Text className="text-xs font-semibold text-primary">
                {code.connected_devices} / {code.max_devices}
              </Text>
            </View>
            <View className="mt-2 h-2 overflow-hidden rounded-full bg-navy-50">
              <View className="h-2 rounded-full bg-primary" style={{ width: `${deviceShare * 100}%` }} />
            </View>
          </View>
        ) : (
          <View className="-mt-10" />
        )}

        {/* Last 7 days, company-wide counts */}
        {stats.data ? (
          <View className="mx-5 mt-6">
            <SectionTitle title="7 derniers jours" />
            <View className="mt-3 flex-row gap-2">
              <Stat value={stats.data.totals.checks} label="pages vérifiées" box="bg-background" text="text-primary" />
              <Stat value={stats.data.totals.blocks} label="bloquées" box="bg-red-50" text="text-red-700" />
              <Stat value={stats.data.totals.warnings} label="avertissements" box="bg-amber-50" text="text-amber-700" />
            </View>
          </View>
        ) : null}

        {/* Alerts */}
        <View className="mx-5 mt-7">
          <SectionTitle title="Alertes" count={alerts.length} />
        </View>
        {feed.isLoading ? (
          <ActivityIndicator className="mt-6" color="#0D2853" />
        ) : alerts.length === 0 ? (
          <View className="mx-5 mt-3 items-center rounded-3xl bg-background px-6 py-8">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-green-50">
              <Feather name="shield" size={22} color="#1E7A36" />
            </View>
            <Text className="mt-3 font-heading text-base text-foreground">Aucune alerte</Text>
            <Text className="mt-1 text-center text-sm leading-5 text-secondary">
              Si une fausse page vous cible, elle apparaîtra ici et sur votre écran de verrouillage.
            </Text>
          </View>
        ) : (
          <View className="mx-5 mt-3 gap-2">
            {alerts.map((n) => {
              const f = formatNotification(n);
              const tone = TONE[f.tone];
              return (
                <View key={n.id} className="flex-row gap-3 rounded-2xl border border-border-subtle bg-background p-4">
                  <View className={`h-10 w-10 items-center justify-center rounded-xl ${tone.box}`}>
                    <Feather name={tone.icon} size={18} color={tone.color} />
                  </View>
                  <View className="flex-1">
                    <View className="flex-row items-start justify-between gap-2">
                      <Text className="flex-1 font-heading text-sm text-foreground">{f.title}</Text>
                      <Text className="text-xs text-muted">{formatWhen(n.created_at)}</Text>
                    </View>
                    {f.body ? <Text className="mt-1 text-sm leading-5 text-secondary">{f.body}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={confirmSignOut}
          disabled={signingOut}
          className="mx-5 mt-10 flex-row items-center justify-center gap-2 rounded-full border border-border bg-background py-3.5 active:opacity-80"
        >
          <Feather name="log-out" size={16} color="#B42D31" />
          <Text className="font-heading text-sm text-red-700">Se déconnecter</Text>
        </Pressable>
        <View className="mx-8 mt-5 flex-row items-start gap-2">
          <Feather name="eye-off" size={13} color="#A8A49B" style={{ marginTop: 2 }} />
          <Text className="flex-1 text-xs leading-5 text-muted">
            Cho9chmen ne lit jamais ce que vous tapez et ne garde aucun historique de navigation.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function HeaderButton({
  icon,
  label,
  onPress,
  busy,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={busy}
      hitSlop={6}
      className="h-10 w-10 items-center justify-center rounded-full bg-white/10 active:bg-white/20"
    >
      {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Feather name={icon} size={18} color="#FFFFFF" />}
    </Pressable>
  );
}

function SectionTitle({ title, count }: { title: string; count?: number }) {
  return (
    <View className="flex-row items-center gap-2">
      <Text className="font-heading-bold text-base text-foreground">{title}</Text>
      {count ? (
        <View className="rounded-full bg-primary px-2 py-0.5">
          <Text className="text-xs font-semibold text-white">{count}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Stat({ value, label, box, text }: { value: number; label: string; box: string; text: string }) {
  return (
    <View className={`flex-1 rounded-2xl p-4 ${box}`}>
      <Text className={`font-heading-bold text-2xl ${text}`}>{value}</Text>
      <Text className={`mt-0.5 text-xs font-semibold ${text}`}>{label}</Text>
    </View>
  );
}
