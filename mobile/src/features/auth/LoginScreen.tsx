import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, login } from './api';
import { useSession } from './session';

/** Company members sign in with the same account as the company console (cho9chmen.tech/org). */
export function LoginScreen() {
  const signIn = useSession((s) => s.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return setError('Saisissez votre e-mail et votre mot de passe.');
    setBusy(true);
    setError(null);
    try {
      const answer = await login(email.trim().toLowerCase(), password);
      if (answer.m2fa_required) {
        setError("La double authentification n'est pas encore prise en charge dans l'application. Utilisez la console web.");
        return;
      }
      await signIn(answer.access_token, answer.refresh_token);
      router.replace('/select');
    } catch (e) {
      setError(
        e instanceof ApiError && (e.status === 401 || e.status === 400)
          ? 'E-mail ou mot de passe incorrect.'
          : e instanceof ApiError && e.status === 403
            ? 'Connexion refusée. Réessayez plus tard ou utilisez la console web.'
            : 'Service injoignable. Vérifiez votre connexion.',
      );
    } finally {
      setBusy(false);
    }
  };

  const field = 'rounded-xl border border-border bg-background px-4 py-3.5 text-base text-foreground';
  return (
    <SafeAreaView className="flex-1 bg-primary">
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-center px-6">
        <Text className="font-heading-bold text-3xl text-white">Cho9chmen</Text>
        <Text className="mt-2 text-base leading-6 text-navy-100">
          Les alertes de votre entreprise : quand une fausse page imite vos pages de connexion, vous êtes prévenu.
        </Text>

        <View className="mt-8 rounded-3xl bg-background p-5">
          <Text className="mb-2 text-sm font-semibold text-foreground">E-mail professionnel</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            className={field}
          />
          <Text className="mb-2 mt-4 text-sm font-semibold text-foreground">Mot de passe</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            onSubmitEditing={submit}
            className={field}
          />
          {error ? <Text className="mt-3 text-sm text-red-700">{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            onPress={submit}
            disabled={busy}
            className="mt-5 items-center rounded-full bg-accent py-4 active:opacity-90"
          >
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text className="font-heading text-base text-white">Se connecter</Text>}
          </Pressable>
          <Text className="mt-4 text-center text-xs leading-5 text-secondary">
            Même compte que la console entreprise. Pas de compte ? Demandez-le à votre équipe informatique.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
