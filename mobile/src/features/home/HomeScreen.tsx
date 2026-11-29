import Feather from '@expo/vector-icons/Feather';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getGuardSettings, getGuardStats, getMyMemberCode, getNotificationFeed, logout } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { formatNotification, formatWhen, type Tone } from '@/features/notifications/format';
import { unregisterThisPhone } from '@/features/notifications/push';

const TONE: Record<Tone, { box: string; icon: keyof typeof Feather.glyphMap; color: string }> = {
  block: { box: 'bg-red-50', icon: 'shield-off', color: '#B42D31' },
  warn: { box: 'bg-amber-50', icon: 'alert-triangle', color: '#B97A12' },
  info: { box: 'bg-navy-50', icon: 'bell', color: '#0D2853' },
};

/** The company's protection at a glance, and its alerts (also received as push notifications). */
export function HomeScreen() {
  const queryClient = useQueryClient();
  const organization = useSession((s) => s.organization);
  const signOut = useSession((s) => s.signOut);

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
  const alerts = (feed.data ?? []).filter((n) => n.type.startsWith('guard.company_'));

  const onSignOut = async () => {
    await unregisterThisPhone();
    await logout();
    await signOut();
    queryClient.clear();
    router.replace('/login');
  };

  const mode = settings.data?.mode;
  return (
    <SafeAreaView className="flex-1 bg-subtle" edges={['top']}>
      <ScrollView
        contentContainerClassName="pb-12"
        refreshControl={<RefreshControl refreshing={feed.isRefetching} onRefresh={() => {
              void feed.refetch();
              void stats.refetch();
            }} />}
      >
        <View className="flex-row items-center justify-between px-5 pt-6">
          <View className="flex-1">
            <Text className="text-xs text-secondary">Cho9chmen</Text>
            <Text className="font-heading-bold text-xl text-primary" numberOfLines={1}>
              {organization?.name ?? 'Votre entreprise'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Changer d'entreprise"
            onPress={() => router.replace('/select')}
            className="h-10 w-10 items-center justify-center rounded-full bg-background"
          >
            <Feather name="repeat" size={18} color="#0D2853" />
          </Pressable>
        </View>

        {/* Protection status */}
        <View className="mx-5 mt-5 rounded-3xl bg-primary p-5">
          <View className="flex-row items-center gap-2 self-start rounded-full bg-white/10 px-3 py-1">
            <View className={`h-2 w-2 rounded-full ${mode === 'warn' ? 'bg-warning' : 'bg-success'}`} />
            <Text className="text-xs font-semibold text-white">Protection active</Text>
          </View>
          <Text className="mt-3 font-heading-bold text-lg text-white">
            {mode === 'warn'
              ? 'Les pages suspectes affichent un avertissement'
              : mode === 'block'
                ? 'La saisie est bloquée sur les fausses pages'
                : 'Vos pages de connexion sont surveillées'}
          </Text>
          {settings.data?.login_domains.length ? (
            <View className="mt-3 flex-row flex-wrap gap-2">
              {settings.data.login_domains.map((d) => (
                <View key={d} className="rounded-full bg-white/10 px-3 py-1">
                  <Text className="text-xs text-white">{d}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <Text className="mt-3 text-xs leading-5 text-navy-100">
            Vous recevez une notification quand une fausse page imite ces pages de connexion.
          </Text>
        </View>

        {/* Enrollment code, for this member's own computer */}
        {myCode.data ? (
          <View className="mx-5 mt-4 flex-row items-center gap-3 rounded-2xl bg-background p-4">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-navy-50">
              <Feather name="key" size={18} color="#0D2853" />
            </View>
            <View className="flex-1">
              <Text className="text-xs text-secondary">Votre code personnel</Text>
              <Text selectable className="font-heading-bold text-lg tracking-widest text-primary">
                {myCode.data.code}
              </Text>
              <Text className="text-xs text-secondary">
                À saisir dans l'extension Chrome Entreprise · {myCode.data.connected_devices}/{myCode.data.max_devices} appareils ·
                nouveau code le {new Date(myCode.data.next_rotation_at).toLocaleDateString('fr-FR')}
              </Text>
            </View>
          </View>
        ) : null}

        {/* This week, company-wide counts */}
        {stats.data ? (
          <View className="mx-5 mt-5">
            <Text className="font-heading-bold text-base text-foreground">7 derniers jours</Text>
            <View className="mt-3 flex-row gap-2">
              <Stat value={stats.data.totals.checks} label="pages vérifiées" box="bg-background" text="text-primary" />
              <Stat value={stats.data.totals.blocks} label="bloquées" box="bg-red-50" text="text-red-700" />
              <Stat value={stats.data.totals.warnings} label="avertissements" box="bg-amber-50" text="text-amber-700" />
            </View>
          </View>
        ) : null}

        {/* Alerts */}
        <Text className="mx-5 mt-7 font-heading-bold text-base text-foreground">Alertes</Text>
        {feed.isLoading ? (
          <Text className="mx-5 mt-3 text-sm text-secondary">Chargement…</Text>
        ) : alerts.length === 0 ? (
          <View className="mx-5 mt-3 rounded-2xl bg-background p-5">
            <Text className="text-sm leading-6 text-secondary">
              Aucune alerte pour l'instant. Si une fausse page imite votre entreprise, elle apparaîtra ici et sur votre écran
              de verrouillage.
            </Text>
          </View>
        ) : (
          <View className="mx-5 mt-3 gap-2">
            {alerts.map((n) => {
              const f = formatNotification(n);
              const tone = TONE[f.tone];
              return (
                <View key={n.id} className="flex-row gap-3 rounded-2xl bg-background p-4">
                  <View className={`h-10 w-10 items-center justify-center rounded-xl ${tone.box}`}>
                    <Feather name={tone.icon} size={18} color={tone.color} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-heading text-sm text-foreground">{f.title}</Text>
                    {f.body ? <Text className="mt-0.5 text-sm leading-5 text-secondary">{f.body}</Text> : null}
                    <Text className="mt-1 text-xs text-muted">{formatWhen(n.created_at)}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <Pressable accessibilityRole="button" onPress={onSignOut} className="mx-5 mt-10 items-center py-3">
          <Text className="text-sm text-secondary underline">Se déconnecter</Text>
        </Pressable>
        <Text className="mx-5 text-center text-xs leading-5 text-muted">
          Les alertes contiennent l'adresse de la fausse page et un nombre de détections, jamais qui l'a ouverte.
        </Text>
      </ScrollView>
    </SafeAreaView>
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
