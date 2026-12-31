import { Pressable, Text as RNText, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { brandAssets } from '../theme/tokens';
import type { OAuthProvider } from './authService';

// Official marks, no recolouring: Google's four-colour "G" on its dark-theme button, Apple's logo in black on a white
// button (Apple's HIG allows white on dark backgrounds). Labels are the exact "Continue with …" wording both brands use.

const GoogleG = () => (
  <Svg width={20} height={20} viewBox="0 0 48 48">
    <Path fill={brandAssets.google.yellow} d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
    <Path fill={brandAssets.google.red} d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
    <Path fill={brandAssets.google.green} d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
    <Path fill={brandAssets.google.blue} d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
  </Svg>
);

const AppleMark = ({ color = brandAssets.apple.black }: { color?: string }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path
      fill={color}
      d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
    />
  </Svg>
);

interface Props {
  provider: OAuthProvider;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** The account modal's taller, friendlier buttons: Apple is dark, Google white, both with 16px corners. */
  variant?: 'default' | 'account';
}

/** Same size and weight for both providers (equal prominence). */
export function ProviderButton({ provider, label, onPress, disabled, variant = 'default' }: Props) {
  const google = provider === 'google';
  const account = variant === 'account';
  const dark = account && provider === 'apple';
  const lightGoogle = account && provider === 'google';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: account ? 56 : 52,
        borderRadius: account ? 16 : 12,
        borderWidth: 1,
        borderColor: dark ? 'brandAssets.account.ink' : lightGoogle ? 'brandAssets.account.googleBorder' : google ? brandAssets.google.border : brandAssets.apple.white,
        backgroundColor: dark ? 'brandAssets.account.ink' : lightGoogle ? 'brandAssets.apple.white' : google ? brandAssets.google.surface : brandAssets.apple.white,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        paddingHorizontal: 16,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{google ? <GoogleG /> : <AppleMark color={dark ? 'brandAssets.apple.white' : brandAssets.apple.black} />}</View>
      <RNText style={{ color: dark ? 'brandAssets.apple.white' : lightGoogle ? 'brandAssets.account.ink' : google ? brandAssets.google.label : brandAssets.apple.black, fontSize: 16, fontWeight: account ? '600' : '500' }}>{label}</RNText>
    </Pressable>
  );
}
