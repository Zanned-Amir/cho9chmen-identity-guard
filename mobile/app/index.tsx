import { Redirect } from 'expo-router';
import { useSession } from '@/features/auth/session';
import { HomeScreen } from '@/features/home/HomeScreen';

export default function Index() {
  const status = useSession((s) => s.status);
  const organization = useSession((s) => s.organization);
  if (status !== 'signedIn') return <Redirect href="/login" />;
  if (!organization) return <Redirect href="/select" />;
  return <HomeScreen />;
}
