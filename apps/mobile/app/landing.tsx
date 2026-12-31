import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Redirect } from 'expo-router';
import { utmProps } from '@gymapp/shared';
import { trackEvent } from '../src/analytics/track';
import { captureAttribution } from '../src/marketing/tracking';

// The router can mount this once on a first visit; count the visit once.
let visitCounted = false;

/**
 * The marketing landing no longer has a screen: the app's home is the onboarding welcome. Ad links still point here,
 * so this route keeps the UTM attribution and immediately opens the onboarding.
 */
export default function Landing() {
  useEffect(() => {
    if (Platform.OS !== 'web' || visitCounted) return;
    visitCounted = true;
    // Keep the UTM tags (first touch) and count the visit with them.
    void captureAttribution().then((a) => trackEvent('landing_view', utmProps(a)));
  }, []);

  return <Redirect href="/onboarding" />;
}
