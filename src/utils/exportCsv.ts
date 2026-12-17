import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { Category, Transaction } from '../types/expense';
import { transactionsToCsv } from './csv';
import { notifyMessage } from './dialogs';

export async function exportTransactionsCsvFile(
  transactions: Transaction[],
  categories: Category[],
  prefix = 'xtrack-export'
): Promise<void> {
  if (transactions.length === 0) {
    notifyMessage('Nothing to Export', 'Add at least one transaction before exporting CSV.');
    return;
  }

  const csv = transactionsToCsv(transactions, categories);
  const filename = `${prefix}-${new Date().toISOString().slice(0, 10)}.csv`;

  try {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      notifyMessage('Export Ready', `Downloaded ${filename}`);
      return;
    }

    const file = new File(Paths.cache, filename);
    file.create({ overwrite: true });
    await file.write(csv);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/csv',
        dialogTitle: 'Export XTrack Transactions',
      });
    } else {
      notifyMessage('Export Saved', `Saved to ${file.uri}`);
    }
  } catch {
    notifyMessage('Export Failed', 'Could not create the CSV export file.');
  }
}
