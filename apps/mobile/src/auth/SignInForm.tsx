import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { authCopy } from './copy';
import {
  type AuthResult,
  type OAuthProvider,
  resendConfirmation,
  sendEmailCode,
  sendPasswordReset,
  saveAppleName,
  signInWithAppleToken,
  signInWithGoogleToken,
  signInWithOAuth,
  signInWithPassword,
  signUpWithPassword,
  verifyEmailCode,
} from './authService';
import type { AuthErrorKind } from './errors';
import { cleanCode, visibleProviders } from './logic';
import { nativeApple, nativeGoogle, googleNativeConfigured } from './nativeSignIn';
import { ProviderButton } from './ProviderButton';
import { openAuthSession } from './browser';
import { authRedirect, oauthEnabled } from './redirects';
import { useResendWait } from './useCountdown';
import { isSupabaseConfigured, supabase } from '../supabase';
import { fonts, useTheme } from '../theme';
import { Button, Icon, Text, TextField } from '../ui';

const isWeb = Platform.OS === 'web';

export type Mode = 'signUp' | 'logIn';
/** choose = the short method picker in the account modal; form = email + password; confirm; code; reset. */
type Step = 'choose' | 'form' | 'confirm' | 'code' | 'reset';

/** Big, rounded inputs (the friendly sign-in look): a tall pill-like field with room on the sides. */
const field = { minHeight: 56, borderRadius: 28, paddingHorizontal: 22, textAlignVertical: 'center' as const };
const centred = { textAlign: 'center' as const };

/** How the person chose to get in (for the funnel analytics). */
export type SignInMethod = 'password' | 'email_code' | 'google' | 'apple';

interface Props {
  initialMode?: Mode;
  /** Called when a sign-in method is used (a button for it was pressed), before the request is made. */
  onMethod?: (method: SignInMethod) => void;
  /** The "Sign in to Fuelift" heading. Off inside the account modal, which has its own title. */
  showHeading?: boolean;
  /** Hide the Create account / Log in tabs when the caller switches the mode itself. */
  hideTabs?: boolean;
  /** The sign-in screen opens the app as soon as a session exists; the account modal keeps its own flow. */
  onSuccess?: () => void;
  /** The account modal's short method picker: Apple, Google, email, and the sign-up/log-in switch. */
  chooser?: boolean;
  /** Switches between signing up and logging in while the chooser is showing. */
  onSwitch?: () => void;
}

/**
 * Everything on the sign-in screen: Create account / Log in, the sign-in code, forgot password and the "check your
 * inbox" state. Shared by the sign-in screen and the account modal on "Building your plan…".
 */
export function SignInForm({ initialMode = 'signUp', onMethod, showHeading = true, hideTabs = false, onSuccess, chooser = false, onSwitch }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [step, setStep] = useState<Step>(chooser ? 'choose' : 'form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; kind?: AuthErrorKind } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const wait = useResendWait(sentAt);

  const go = (next: Step) => {
    setStep(next);
    setError(null);
    setNotice(null);
  };

  /** Runs one auth call with the busy flag and error handling shared by every button. */
  async function run<T extends AuthResult | { ok: true; needsConfirmation: boolean } | { ok: false; error: string; kind?: AuthErrorKind }>(fn: () => Promise<T>): Promise<T | undefined> {
    setError(null);
    setNotice(null);
    if (!isSupabaseConfigured) {
      setError({ message: authCopy.configError });
      return undefined;
    }
    setBusy(true);
    try {
      const r = await fn();
      if (!r.ok) setError({ message: r.error, kind: r.kind });
      return r;
    } catch {
      setError({ message: authCopy.genericError });
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  const afterAuth = async () => {
    // Let the auth provider publish the new session before the protected route leaves the sign-in screen.
    await new Promise((resolve) => setTimeout(resolve, 100));
    onSuccess?.();
  };

  const submit = async () => {
    onMethod?.('password');
    if (mode === 'signUp') {
      const r = await run(() => signUpWithPassword(supabase, email, password, authRedirect('auth')));
      if (r?.ok && r.needsConfirmation) {
        setSentAt(Date.now());
        go('confirm');
      } else if (r?.ok) {
        await afterAuth();
      }
    } else {
      const r = await run(() => signInWithPassword(supabase, email, password));
      if (r?.ok) await afterAuth();
    }
  };

  const resend = async () => {
    const r = await run(() => resendConfirmation(supabase, email, authRedirect('auth')));
    if (r?.ok) {
      setSentAt(Date.now());
      setNotice(authCopy.resent);
    }
  };

  const sendCode = async () => {
    onMethod?.('email_code');
    const r = await run(() => sendEmailCode(supabase, email));
    if (r?.ok) setCodeSent(true);
  };
  const verifyCode = async () => {
    const r = await run(() => verifyEmailCode(supabase, email, code));
    if (r?.ok) await afterAuth();
  };

  const sendReset = async () => {
    const r = await run(() => sendPasswordReset(supabase, email, authRedirect('reset-password')));
    if (r?.ok) setNotice(authCopy.resetSent);
  };

  const browserOAuth = (provider: OAuthProvider) => run(() => signInWithOAuth(supabase, provider, authRedirect('auth'), isWeb ? undefined : openAuthSession));

  // Google: the phone's account picker when it is set up, otherwise the browser flow (web and fallback).
  const onGoogle = () => {
    onMethod?.('google');
    if (isWeb || !googleNativeConfigured) return browserOAuth('google');
    return run(async () => {
      const r = await nativeGoogle();
      if (r.status === 'cancelled') return { ok: true as const }; // backed out: no error
      return r.status === 'ok' ? signInWithGoogleToken(supabase, r.idToken) : { ok: false as const, error: authCopy.genericError };
    });
  };
  // Apple: the system sheet on iOS (hashed nonce to Apple, raw nonce to Supabase); the browser flow elsewhere.
  const onApple = () => {
    onMethod?.('apple');
    if (Platform.OS !== 'ios') return browserOAuth('apple');
    return run(async () => {
      const r = await nativeApple();
      if (r.status === 'cancelled') return { ok: true as const };
      if (r.status === 'error') return { ok: false as const, error: authCopy.genericError };
      const result = await signInWithAppleToken(supabase, r.identityToken, r.rawNonce);
      if (result.ok) {
        // Apple sends the name only now, on the first sign-in: keep it.
        const { data } = await supabase.auth.getUser();
        if (data.user) await saveAppleName(supabase, data.user.id, r.fullName);
      }
      return result;
    });
  };
  const providers = visibleProviders(oauthEnabled, Platform.OS);

  const emailField = (
    <TextField
      value={email}
      onChangeText={setEmail}
      placeholder={authCopy.emailPlaceholder}
      accessibilityLabel={authCopy.emailLabel}
      autoCapitalize="none"
      autoComplete="email"
      autoCorrect={false}
      keyboardType="email-address"
      textContentType="emailAddress"
      style={field}
    />
  );

  const errorBlock = error ? (
    <View style={{ gap: 8 }}>
      <Text tone="danger" accessibilityRole="alert">{error.message}</Text>
      {error.kind === 'email_not_confirmed' ? <Button label={authCopy.resend} variant="secondary" loading={busy} disabled={wait > 0} onPress={() => void resend()} /> : null}
      {error.kind === 'already_registered' ? <Button label={authCopy.modes.logIn} variant="secondary" onPress={() => { setMode('logIn'); setError(null); }} /> : null}
    </View>
  ) : null;

  if (step === 'choose') {
    const emailLabel = mode === 'signUp' ? authCopy.emailSignUp : authCopy.emailLogIn;
    const methodStyle = {
      minHeight: 56,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.card,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: 10,
      paddingHorizontal: 16,
    };
    return (
      <View style={{ gap: 12 }}>
        {providers.apple ? <ProviderButton provider="apple" variant="account" label={authCopy.apple} disabled={busy} onPress={() => void onApple()} /> : null}
        {providers.google ? <ProviderButton provider="google" variant="account" label={authCopy.google} disabled={busy} onPress={() => void onGoogle()} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={emailLabel} onPress={() => { setError(null); setNotice(null); setStep('form'); }} style={methodStyle}>
          <Icon name="mail-outline" size={20} color={colors.violetText} />
          <Text style={{ fontFamily: fonts.title, fontSize: 16, color: colors.ink }}>{emailLabel}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mode === 'signUp' ? authCopy.haveAccount : authCopy.newHere}
          onPress={onSwitch}
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: fonts.title, fontSize: 15, color: colors.violetText }}>{mode === 'signUp' ? authCopy.haveAccount : authCopy.newHere}</Text>
        </Pressable>
        <Text style={{ textAlign: 'center', fontSize: 12, lineHeight: 18, color: colors.muted }}>
          {authCopy.termsPrefix}
          <Text accessibilityRole="link" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })} style={{ color: colors.violetText, fontFamily: fonts.label }}>{authCopy.terms}</Text>
          {authCopy.termsAnd}
          <Text accessibilityRole="link" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })} style={{ color: colors.violetText, fontFamily: fonts.label }}>{authCopy.privacy}</Text>
          {authCopy.termsSuffix}
        </Text>
      </View>
    );
  }

  if (step === 'confirm') {
    return (
      <View style={{ gap: 20 }}>
        <Text variant="display" accessibilityRole="header" style={centred}>{authCopy.confirmTitle}</Text>
        <Text tone="muted" style={centred}>{authCopy.confirmBody(email.trim())}</Text>
        <Button label={wait > 0 ? authCopy.resendIn(wait) : authCopy.resend} variant="secondary" loading={busy} disabled={wait > 0} onPress={() => void resend()} />
        {notice ? <Text tone="accent" accessibilityLiveRegion="polite">{notice}</Text> : null}
        {errorBlock}
        <Button label={authCopy.backToLogIn} variant="ghost" onPress={() => { setMode('logIn'); go('form'); }} />
      </View>
    );
  }

  if (step === 'reset') {
    return (
      <View style={{ gap: 20 }}>
        <Text variant="display" accessibilityRole="header" style={centred}>{authCopy.resetTitle}</Text>
        <Text tone="muted" style={centred}>{authCopy.resetBody}</Text>
        {emailField}
        <Button label={authCopy.resetSend} loading={busy} onPress={() => void sendReset()} />
        {notice ? <Text tone="accent" accessibilityLiveRegion="polite">{notice}</Text> : null}
        {errorBlock}
        <Button label={authCopy.backToLogIn} variant="ghost" onPress={() => go('form')} />
      </View>
    );
  }

  if (step === 'code') {
    return (
      <View style={{ gap: 20 }}>
        <Text variant="display" accessibilityRole="header" style={centred}>{authCopy.codeOption}</Text>
        {codeSent ? (
          <>
            <Text tone="muted">{authCopy.codeSent(email.trim())}</Text>
            <TextField
              value={code}
              onChangeText={(v) => setCode(cleanCode(v))}
              placeholder={authCopy.codePlaceholder}
              accessibilityLabel={authCopy.codeLabel}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              style={field}
            />
            <Button label={authCopy.codeSubmit} loading={busy} onPress={() => void verifyCode()} />
            <Button label={authCopy.codeBack} variant="ghost" onPress={() => { setCodeSent(false); setCode(''); setError(null); }} />
          </>
        ) : (
          <>
            {emailField}
            <Button label={authCopy.codeSend} loading={busy} onPress={() => void sendCode()} />
          </>
        )}
        {errorBlock}
        <Button label={authCopy.backToLogIn} variant="ghost" onPress={() => go('form')} />
      </View>
    );
  }

  return (
    <View style={{ gap: 20 }}>
      {chooser ? <Button label={authCopy.back} variant="ghost" onPress={() => go('choose')} /> : null}
      {showHeading ? (
        <View style={{ gap: 8 }}>
          <Text variant="display" accessibilityRole="header" style={centred}>{authCopy.title}</Text>
          <Text tone="muted" style={centred}>{authCopy.subtitle}</Text>
        </View>
      ) : null}

      {hideTabs ? null : (
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8 }}>
        {(['signUp', 'logIn'] as const).map((m) => (
          <View key={m} style={{ flex: 1 }}>
            <Button
              label={authCopy.modes[m]}
              variant={mode === m ? 'tinted' : 'secondary'}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === m }}
              aria-selected={mode === m}
              onPress={() => { setMode(m); setError(null); }}
            />
          </View>
        ))}
      </View>
      )}

      <View style={{ gap: 12 }}>
        {emailField}
        <TextField
          value={password}
          onChangeText={setPassword}
          placeholder={authCopy.passwordPlaceholder}
          accessibilityLabel={authCopy.passwordLabel}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
          textContentType={mode === 'signUp' ? 'newPassword' : 'password'}
          onSubmitEditing={() => void submit()}
          style={field}
        />
        <Button label={showPassword ? authCopy.hidePassword : authCopy.showPassword} variant="ghost" onPress={() => setShowPassword((v) => !v)} />
        <Button
          label={busy ? (mode === 'signUp' ? authCopy.creatingAccount : authCopy.loggingIn) : mode === 'signUp' ? authCopy.createAccount : authCopy.logIn}
          loading={busy}
          onPress={() => void submit()}
        />
        {errorBlock}
        {mode === 'logIn' ? <Button label={authCopy.forgotPassword} variant="ghost" onPress={() => go('reset')} /> : null}
        <Button label={authCopy.codeOption} variant="ghost" onPress={() => go('code')} />
      </View>

      {!chooser && (providers.google || providers.apple) ? (
        <View style={{ gap: 8 }}>
          {providers.google ? <ProviderButton provider="google" label={authCopy.google} disabled={busy} onPress={() => void onGoogle()} /> : null}
          {providers.apple ? <ProviderButton provider="apple" label={authCopy.apple} disabled={busy} onPress={() => void onApple()} /> : null}
        </View>
      ) : null}
    </View>
  );
}
