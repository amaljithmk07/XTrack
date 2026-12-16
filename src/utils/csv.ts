import { Category, PaymentMethod, RecurrenceFrequency, Transaction, TransactionType } from '../types/expense';
import { isValidDateISO } from './format';

const CSV_HEADERS = ['Date', 'Type', 'Category', 'Title', 'Amount', 'Payment Method', 'Recurrence', 'Note'];

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function transactionsToCsv(transactions: Transaction[], categories: Category[]): string {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const sorted = [...transactions].sort((a, b) => b.dateISO.localeCompare(a.dateISO));

  const lines = [CSV_HEADERS.join(',')];
  for (const tx of sorted) {
    const row = [
      tx.dateISO,
      tx.type,
      categoryMap.get(tx.categoryId) ?? 'Other',
      tx.title,
      tx.amount.toFixed(2),
      tx.paymentMethod,
      tx.recurrence,
      tx.note ?? '',
    ].map(escapeCsvCell);
    lines.push(row.join(','));
  }
  return lines.join('\n');
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

const VALID_METHODS = new Set<PaymentMethod>(['card', 'cash', 'bank', 'upi', 'other']);
const VALID_RECURRENCE = new Set<RecurrenceFrequency>(['none', 'weekly', 'monthly']);

export function parseCsvToTransactions(csvText: string, categories: Category[]): Transaction[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length <= 1) return [];

  const results: Transaction[] = [];
  const now = Date.now();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 5) continue;

    const [dateISO, rawType, categoryName, title, rawAmount, rawMethod, rawRecurrence, note] = cols;
    if (!isValidDateISO(dateISO.trim())) continue;

    const type: TransactionType = rawType.trim().toLowerCase() === 'income' ? 'income' : 'expense';
    const amount = Number.parseFloat(rawAmount.trim());
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const matchedCategory = categories.find(
      (c) => c.type === type && c.name.toLowerCase() === categoryName.trim().toLowerCase()
    );
    const fallbackId = type === 'income' ? 'inc-other' : 'exp-other';

    const methodCandidate = (rawMethod?.trim().toLowerCase() ?? 'card') as PaymentMethod;
    const paymentMethod: PaymentMethod = VALID_METHODS.has(methodCandidate) ? methodCandidate : 'other';

    const recCandidate = (rawRecurrence?.trim().toLowerCase() ?? 'none') as RecurrenceFrequency;
    const recurrence: RecurrenceFrequency = VALID_RECURRENCE.has(recCandidate) ? recCandidate : 'none';

    results.push({
      id: `imp_${now}_${i}_${Math.random().toString(36).slice(2, 7)}`,
      dateISO: dateISO.trim(),
      type,
      categoryId: matchedCategory?.id ?? fallbackId,
      title: title.trim() || matchedCategory?.name || 'Imported Entry',
      amount,
      paymentMethod,
      recurrence,
      note: note?.trim() ? note.trim() : undefined,
      createdAt: new Date(now - i * 1000).toISOString(),
    });
  }

  return results;
}
