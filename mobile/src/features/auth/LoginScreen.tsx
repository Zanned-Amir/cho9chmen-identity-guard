import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, login } from './api';
import { useSession } from './session';

/** Company members sign in with the same account as the company console (cho9chmen.tech/org). */
export function LoginScreen() {
  const signIn = useSession((s) => s.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<'email' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canSubmit = email.trim().length > 0 && password.length > 0 && !busy;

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
      console.warn('[login]', e);
      setError(describeLoginError(e));
    } finally {
      setBusy(false);
    }
  };

  const field = (name: 'email' | 'password') =>
    `flex-row items-center gap-3 rounded-2xl border bg-subtle px-4 ${focused === name ? 'border-primary' : 'border-border'}`;

  return (
    <SafeAreaView className="flex-1 bg-primary">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView contentContainerClassName="flex-grow justify-center px-6 py-10" keyboardShouldPersistTaps="handled">
          <Image
            source={require('../../../assets/lockup-white.png')}
            accessibilityLabel="Cho9chmen Identity Guard"
            style={{ width: 208, height: 49 }}
            resizeMode="contain"
          />
          <Text className="mt-6 font-heading-bold text-3xl leading-9 text-white">Rod belek !</Text>
          <Text className="mt-2 text-base leading-6 text-navy-100">
            Recevez les alertes de votre entreprise quand une fausse page imite vos pages de connexion.
          </Text>

          <View className="mt-8 rounded-3xl bg-background p-6">
            <Text className="font-heading-bold text-xl text-primary">Connexion</Text>
            <Text className="mt-1 text-sm text-secondary">Le même compte que la console entreprise.</Text>

            <Text className="mb-2 mt-6 text-sm font-semibold text-foreground">E-mail professionnel</Text>
            <View className={field('email')}>
              <Feather name="mail" size={18} color={focused === 'email' ? '#0D2853' : '#A8A49B'} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocused('email')}
                onBlur={() => setFocused(null)}
                placeholder="prenom.nom@entreprise.tn"
                placeholderTextColor="#A8A49B"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                returnKeyType="next"
                className="flex-1 py-3.5 text-base text-foreground"
              />
            </View>

            <Text className="mb-2 mt-4 text-sm font-semibold text-foreground">Mot de passe</Text>
            <View className={field('password')}>
              <Feather name="lock" size={18} color={focused === 'password' ? '#0D2853' : '#A8A49B'} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocused('password')}
                onBlur={() => setFocused(null)}
                secureTextEntry={!showPassword}
                autoComplete="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                className="flex-1 py-3.5 text-base text-foreground"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={12}
              >
                <Feather name={showPassword ? 'eye-off' : 'eye'} size={18} color="#66635C" />
              </Pressable>
            </View>

            {error ? (
              <View className="mt-4 flex-row gap-2 rounded-2xl bg-red-50 p-3">
                <Feather name="alert-circle" size={16} color="#B42D31" style={{ marginTop: 2 }} />
                <Text className="flex-1 text-sm leading-5 text-red-700">{error}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit }}
              onPress={submit}
              disabled={!canSubmit}
              className={`mt-6 flex-row items-center justify-center gap-2 rounded-full py-4 ${
                canSubmit ? 'bg-accent active:opacity-90' : 'bg-accent/40'
              }`}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text className="font-heading text-base text-white">Se connecter</Text>
                  <Feather name="arrow-right" size={18} color="#FFFFFF" />
                </>
              )}
            </Pressable>

            <Text className="mt-5 text-center text-xs leading-5 text-secondary">
              Pas de compte ? Demandez-le à votre équipe informatique.
            </Text>
          </View>

          <Text className="mt-8 text-center text-xs text-navy-100">مع الشقشمان تحس بالامان</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// "Service injoignable" only for a real network failure; anything else says what failed.
function describeLoginError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 401 || e.status === 400) return 'E-mail ou mot de passe incorrect.';
    if (e.status === 403) return 'Connexion refusée pour ce compte. Utilisez la console web ou contactez votre équipe.';
    if (e.status === 429) return 'Trop de tentatives. Patientez une minute puis réessayez.';
    return `Le serveur a répondu une erreur (${e.status}). Réessayez dans un instant.`;
  }
  if (e instanceof TypeError) return 'Service injoignable. Vérifiez votre connexion internet.';
  return `Connexion impossible : ${e instanceof Error ? e.message : 'erreur inattendue'}.`;
}
