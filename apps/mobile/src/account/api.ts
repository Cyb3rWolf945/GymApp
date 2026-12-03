import { Platform, Share } from 'react-native';
import { supabase } from '../supabase';

/** What to download: a ZIP of CSV files, or a readable PDF summary (web). Phones get the CSV files as one text to share. */
export type ExportFormat = 'zip' | 'pdf' | 'csv-text';

/** The user's data (Edge Function `export-data`): a Blob for the ZIP and the PDF, a string for the text, or null on failure. */
export async function fetchExport(format: ExportFormat): Promise<Blob | string | null> {
  const { data, error } = await supabase.functions.invoke('export-data', { body: { format } });
  if (error || !data) return null;
  return data as Blob | string;
}

const stamp = () => new Date().toISOString().slice(0, 10);

/** Web: download a file. Native: the system share sheet (save to Files, send to yourself, ...). */
export async function deliverExport(file: Blob | string, format: ExportFormat): Promise<void> {
  if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof file !== 'string') {
    const url = URL.createObjectURL(format === 'pdf' ? new Blob([file], { type: 'application/pdf' }) : new Blob([file], { type: 'application/zip' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'pdf' ? `fuelift-summary-${stamp()}.pdf` : `fuelift-export-${stamp()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  await Share.share({ message: typeof file === 'string' ? file : await file.text(), title: 'Fuelift export' });
}

/** Delete the account and all its data, cancelling the subscription (Edge Function `delete-account`). */
export async function deleteAccount(): Promise<boolean> {
  const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
  return !error;
}
