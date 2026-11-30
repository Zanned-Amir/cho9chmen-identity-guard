import Feather from '@expo/vector-icons/Feather';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listMyOrganizations } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';

/** One company: opened directly. Several: the member picks one (alerts arrive for all of them). */
export function SelectOrgScreen() {
  const selectOrganization = useSession((s) => s.selectOrganization);
  const { data: memberships, isLoading, isError, refetch } = useQuery({ queryKey: ['my-organizations'], queryFn: listMyOrganizations });

  const open = async (id: number, name: string) => {
    await selectOrganization({ id, name });
    router.replace('/');
  };

  useEffect(() => {
    if (memberships?.length === 1) void open(memberships[0].organization.id, memberships[0].organization.name);
  }, [memberships]);

  return (
    <SafeAreaView className="flex-1 bg-primary" edges={['top']}>
      <View className="bg-primary px-5 pb-8 pt-4">
        <Image source={require('../../../assets/mark-white.png')} style={{ width: 36, height: 36 }} />
        <Text className="mt-5 font-heading-bold text-2xl text-white">Votre entreprise</Text>
        <Text className="mt-1 text-sm text-navy-100">Choisissez l'entreprise dont vous voulez suivre les alertes.</Text>
      </View>
      <ScrollView className="flex-1 bg-subtle" contentContainerClassName="p-5">
        {isLoading ? (
          <ActivityIndicator className="mt-10" color="#0D2853" />
        ) : isError ? (
          <Pressable
            onPress={() => refetch()}
            className="flex-row items-center gap-3 rounded-2xl border border-border-subtle bg-background p-5 active:opacity-80"
          >
            <Feather name="refresh-cw" size={18} color="#0D2853" />
            <Text className="flex-1 text-sm text-foreground">Impossible de charger vos entreprises. Touchez pour réessayer.</Text>
          </Pressable>
        ) : memberships && memberships.length > 0 ? (
          <View className="gap-3">
            {memberships.map((m) => (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                onPress={() => open(m.organization.id, m.organization.name)}
                className="flex-row items-center gap-3 rounded-2xl border border-border-subtle bg-background p-4 active:opacity-80"
              >
                <View className="h-11 w-11 items-center justify-center rounded-xl bg-navy-50">
                  <Feather name="briefcase" size={20} color="#0D2853" />
                </View>
                <View className="flex-1">
                  <Text className="font-heading text-base text-foreground">{m.organization.name}</Text>
                  {m.role ? <Text className="text-xs text-secondary">{m.role.label ?? m.role.name}</Text> : null}
                </View>
                <Feather name="chevron-right" size={18} color="#A8A49B" />
              </Pressable>
            ))}
          </View>
        ) : (
          <View className="items-center rounded-3xl bg-background px-6 py-8">
            <Feather name="users" size={22} color="#0D2853" />
            <Text className="mt-3 text-center text-sm leading-6 text-foreground">
              Votre compte n'est rattaché à aucune entreprise. Demandez à votre équipe informatique de vous inviter dans la
              console Cho9chmen.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
