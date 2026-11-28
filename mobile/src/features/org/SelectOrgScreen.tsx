import Feather from '@expo/vector-icons/Feather';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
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
    <SafeAreaView className="flex-1 bg-subtle">
      <ScrollView contentContainerClassName="p-5 pt-8">
        <Text className="font-heading-bold text-2xl text-primary">Votre entreprise</Text>
        <Text className="mt-1 text-sm text-secondary">Choisissez l'entreprise à suivre.</Text>
        {isLoading ? (
          <ActivityIndicator className="mt-10" color="#0D2853" />
        ) : isError ? (
          <Pressable onPress={() => refetch()} className="mt-8 rounded-2xl bg-background p-5">
            <Text className="text-sm text-foreground">Impossible de charger vos entreprises. Toucher pour réessayer.</Text>
          </Pressable>
        ) : memberships && memberships.length > 0 ? (
          <View className="mt-6 gap-3">
            {memberships.map((m) => (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                onPress={() => open(m.organization.id, m.organization.name)}
                className="flex-row items-center gap-3 rounded-2xl bg-background p-4 active:opacity-80"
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
          <View className="mt-8 rounded-2xl bg-background p-5">
            <Text className="text-sm leading-6 text-foreground">
              Votre compte n'est rattaché à aucune entreprise. Demandez à votre équipe informatique de vous inviter dans la
              console Cho9chmen.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
