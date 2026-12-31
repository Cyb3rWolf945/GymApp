import { useLocalSearchParams, useRouter } from 'expo-router';
import { SignInForm } from '../../src/auth/SignInForm';
import { Screen } from '../../src/ui';

export default function SignIn() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const router = useRouter();
  return (
    <Screen center framed keyboardTaps>
      <SignInForm initialMode={params.mode === 'login' ? 'logIn' : 'signUp'} onSuccess={() => router.replace('/(app)' as never)} />
    </Screen>
  );
}
