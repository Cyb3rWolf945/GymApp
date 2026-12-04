import { useState } from 'react';
import { Platform, View } from 'react-native';
import { type ExportFormat, deleteAccount, deliverExport, fetchExport } from '../../../src/account/api';
import { signOut } from '../../../src/auth/authService';
import { en } from '../../../src/copy/en';
import { supabase } from '../../../src/supabase';
import { useTheme } from '../../../src/theme';
import { BottomSheet, Button, PageHeader, Screen, Text, useToast } from '../../../src/ui';

const d = en.home.data;

/** Settings → Your data: export everything you have stored, or delete the account. */
export default function DataSettings() {
  const { spacing } = useTheme();
  const toast = useToast();
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportMyData = async (format: ExportFormat) => {
    setExporting(format);
    setError(null);
    const file = await fetchExport(format);
    if (!file) {
      setExporting(null);
      return setError(d.exportError);
    }
    await deliverExport(file, format);
    setExporting(null);
    toast.show(d.exportDone, 'success');
  };

  const deleteMyAccount = async () => {
    setDeleting(true);
    setError(null);
    const ok = await deleteAccount();
    if (!ok) {
      setDeleting(false);
      return setError(d.deleteError);
    }
    setConfirming(false);
    // The auth user is gone: end the local session (the root layout then shows onboarding).
    await signOut(supabase);
  };

  return (
    <Screen variant="reading">
      <PageHeader title={d.title} />
      <Text tone="muted">{d.exportBody}</Text>
      <Button label={d.export} variant="secondary" loading={exporting === (Platform.OS === 'web' ? 'zip' : 'csv-text')} disabled={exporting !== null} onPress={() => void exportMyData(Platform.OS === 'web' ? 'zip' : 'csv-text')} />
      {Platform.OS === 'web' ? (
        <>
          <Text tone="muted">{d.exportPdfBody}</Text>
          <Button label={d.exportPdf} variant="secondary" loading={exporting === 'pdf'} disabled={exporting !== null} onPress={() => void exportMyData('pdf')} />
        </>
      ) : null}
      {error && !confirming ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
      <View style={{ height: spacing.sm }} />
      <Button label={d.delete} variant="danger" onPress={() => { setError(null); setConfirming(true); }} />
      <BottomSheet visible={confirming} onClose={() => !deleting && setConfirming(false)} title={d.deleteTitle} closeLabel={en.common.close}>
        <Text tone="muted">{d.deleteBody}</Text>
        {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
        <Button label={d.deleteConfirm} variant="danger" loading={deleting} onPress={() => void deleteMyAccount()} />
        <Button label={d.deleteCancel} variant="secondary" disabled={deleting} onPress={() => setConfirming(false)} />
      </BottomSheet>
    </Screen>
  );
}
