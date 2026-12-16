import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CURRENCIES, PAYMENT_METHODS } from '../constants/categories';
import { useExpenses } from '../context/ExpenseContext';
import {
  PaymentMethod,
  RecurrenceFrequency,
  Transaction,
  TransactionType,
} from '../types/expense';
import { addDaysISO, isValidDateISO, toDateISO } from '../utils/format';
import { SheetHandle } from './SheetHandle';

interface AddTransactionModalProps {
  visible: boolean;
  editingTransaction: Transaction | null;
  initialType?: TransactionType;
  initialCategoryId?: string;
  onClose: () => void;
}

const RECURRENCE_OPTIONS: { id: RecurrenceFrequency; label: string }[] = [
  { id: 'none', label: 'One-time' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  visible,
  editingTransaction,
  initialType = 'expense',
  initialCategoryId,
  onClose,
}) => {
  const {
    data,
    theme,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  } = useExpenses();

  const [type, setType] = useState<TransactionType>('expense');
  const [amountText, setAmountText] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [categoryId, setCategoryId] = useState('exp-food');
  const [dateISO, setDateISO] = useState(() => toDateISO(new Date()));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [recurrence, setRecurrence] = useState<RecurrenceFrequency>('none');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCategories = useMemo(
    () => data.categories.filter((c) => c.type === type),
    [data.categories, type]
  );

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountText(String(editingTransaction.amount));
      setTitle(editingTransaction.title);
      setNote(editingTransaction.note ?? '');
      setCategoryId(editingTransaction.categoryId);
      setDateISO(editingTransaction.dateISO);
      setPaymentMethod(editingTransaction.paymentMethod);
      setRecurrence(editingTransaction.recurrence);
      setShowMoreOptions(
        Boolean(editingTransaction.note) || editingTransaction.recurrence !== 'none'
      );
    } else {
      const nextType = initialType;
      const fallbackCat = nextType === 'income' ? 'inc-salary' : 'exp-food';
      setType(nextType);
      setAmountText('');
      setTitle('');
      setNote('');
      setCategoryId(initialCategoryId ?? fallbackCat);
      setDateISO(toDateISO(new Date()));
      setPaymentMethod('upi');
      setRecurrence('none');
      setShowMoreOptions(false);
    }
  }, [visible, editingTransaction, initialType, initialCategoryId]);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const matching = data.categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === categoryId) && matching.length > 0) {
      setCategoryId(matching[0].id);
    }
  };

  const handleSave = () => {
    const parsedAmount = Number.parseFloat(amountText.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    if (!isValidDateISO(dateISO.trim())) {
      setError('Date must be a valid YYYY-MM-DD value.');
      return;
    }

    const selectedCat = data.categories.find((c) => c.id === categoryId);
    const finalTitle = title.trim() || selectedCat?.name || (type === 'income' ? 'Income' : 'Expense');

    const payload = {
      type,
      amount: Math.round(parsedAmount * 100) / 100,
      categoryId: selectedCat?.id ?? (type === 'income' ? 'inc-other' : 'exp-other'),
      title: finalTitle,
      note: note.trim() ? note.trim() : undefined,
      dateISO: dateISO.trim(),
      paymentMethod,
      recurrence,
    };

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, payload);
    } else {
      addTransaction(payload);
    }
    onClose();
  };

  const handleDelete = () => {
    if (!editingTransaction) return;
    deleteTransaction(editingTransaction.id);
    onClose();
  };

  const currencySymbol = CURRENCIES[data.settings.currency]?.symbol ?? '$';
  const todayISO = toDateISO(new Date());
  const yesterdayISO = addDaysISO(todayISO, -1);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.glassBorder }]}>
          <SheetHandle theme={theme} />
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
              {editingTransaction ? 'Edit Entry' : 'New Entry'}
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Segmented Type Toggle */}
            <View style={[styles.segmented, { backgroundColor: theme.background }]}>
              <Pressable
                onPress={() => handleTypeSwitch('expense')}
                style={[
                  styles.segmentBtn,
                  type === 'expense' && { backgroundColor: theme.expense },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: type === 'expense' ? '#FFFFFF' : theme.textSecondary },
                  ]}
                >
                  Expense
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleTypeSwitch('income')}
                style={[
                  styles.segmentBtn,
                  type === 'income' && { backgroundColor: theme.income },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: type === 'income' ? '#FFFFFF' : theme.textSecondary },
                  ]}
                >
                  Income
                </Text>
              </Pressable>
            </View>

            {/* Amount */}
            <View
              style={[
                styles.amountCard,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.currencySign, { color: theme.textMuted }]}>
                {currencySymbol}
              </Text>
              <TextInput
                value={amountText}
                onChangeText={(txt) => {
                  setAmountText(txt);
                  if (error) setError(null);
                }}
                placeholder="0.00"
                placeholderTextColor={theme.textMuted}
                keyboardType="decimal-pad"
                style={[styles.amountInput, { color: theme.textPrimary }]}
              />
            </View>

            {error && (
              <View style={[styles.errorBanner, { backgroundColor: theme.expenseSoft }]}>
                <MaterialCommunityIcons name="alert-circle-outline" size={16} color={theme.expense} />
                <Text style={[styles.errorText, { color: theme.expense }]}>{error}</Text>
              </View>
            )}

            {/* Title & Note */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={type === 'expense' ? 'e.g., Coffee, Groceries, Rent' : 'e.g., Salary, Freelance'}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.textInput,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
              />
            </View>

            {/* Categories */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Category</Text>
              <View style={styles.categoryGrid}>
                {filteredCategories.map((cat) => {
                  const active = cat.id === categoryId;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={[
                        styles.catPill,
                        {
                          backgroundColor: active ? `${cat.color}20` : theme.background,
                          borderColor: active ? cat.color : theme.border,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={cat.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                        size={16}
                        color={cat.color}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.catPillText,
                          { color: active ? theme.textPrimary : theme.textSecondary },
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Date */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Date</Text>
              <View style={styles.dateRow}>
                <Pressable
                  onPress={() => setDateISO(todayISO)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: dateISO === todayISO ? theme.primarySoft : theme.background,
                      borderColor: dateISO === todayISO ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: dateISO === todayISO ? theme.primary : theme.textSecondary },
                    ]}
                  >
                    Today
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setDateISO(yesterdayISO)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: dateISO === yesterdayISO ? theme.primarySoft : theme.background,
                      borderColor: dateISO === yesterdayISO ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: dateISO === yesterdayISO ? theme.primary : theme.textSecondary },
                    ]}
                  >
                    Yesterday
                  </Text>
                </Pressable>
                <View style={styles.dateStepper}>
                  <Pressable
                    onPress={() => {
                      if (isValidDateISO(dateISO)) setDateISO(addDaysISO(dateISO, -1));
                    }}
                    style={[styles.stepBtn, { borderColor: theme.border, backgroundColor: theme.background }]}
                  >
                    <MaterialCommunityIcons name="minus" size={16} color={theme.textPrimary} />
                  </Pressable>
                  <TextInput
                    value={dateISO}
                    onChangeText={setDateISO}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.dateInput,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={() => {
                      if (isValidDateISO(dateISO)) setDateISO(addDaysISO(dateISO, 1));
                    }}
                    style={[styles.stepBtn, { borderColor: theme.border, backgroundColor: theme.background }]}
                  >
                    <MaterialCommunityIcons name="plus" size={16} color={theme.textPrimary} />
                  </Pressable>
                </View>
              </View>
            </View>

            <Pressable
              onPress={() => setShowMoreOptions((prev) => !prev)}
              style={[styles.moreToggle, { borderColor: theme.border }]}
            >
              <Text style={[styles.moreToggleText, { color: theme.primary }]}>
                {showMoreOptions ? 'Hide extra options' : 'More options (payment, repeat, note)'}
              </Text>
              <MaterialCommunityIcons
                name={showMoreOptions ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={theme.primaryBright}
              />
            </Pressable>

            {showMoreOptions && (
              <>
                {/* Payment Method */}
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Payment Method</Text>
                  <View style={styles.chipRow}>
                    {PAYMENT_METHODS.map((pm) => {
                      const active = pm.id === paymentMethod;
                      return (
                        <Pressable
                          key={pm.id}
                          onPress={() => setPaymentMethod(pm.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? theme.primarySoft : theme.background,
                              borderColor: active ? theme.primary : theme.border,
                            },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={pm.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                            size={14}
                            color={active ? theme.primaryBright : theme.textSecondary}
                          />
                          <Text
                            style={[
                              styles.chipText,
                              { color: active ? theme.primary : theme.textSecondary },
                            ]}
                          >
                            {pm.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Recurrence */}
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Repeat</Text>
                  <View style={styles.chipRow}>
                    {RECURRENCE_OPTIONS.map((opt) => {
                      const active = opt.id === recurrence;
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => setRecurrence(opt.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? theme.primarySoft : theme.background,
                              borderColor: active ? theme.primary : theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: active ? theme.primary : theme.textSecondary },
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Note */}
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Note (optional)</Text>
                  <TextInput
                    value={note}
                    onChangeText={setNote}
                    placeholder="Add details or merchant note..."
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                      },
                    ]}
                  />
                </View>
              </>
            )}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            {editingTransaction && (
              <Pressable
                onPress={handleDelete}
                style={[styles.deleteAction, { backgroundColor: theme.expenseSoft }]}
              >
                <MaterialCommunityIcons name="trash-can-outline" size={20} color={theme.expense} />
              </Pressable>
            )}
            <Pressable
              onPress={handleSave}
              style={[
                styles.saveBtn,
                { backgroundColor: type === 'income' ? theme.income : theme.primary },
              ]}
            >
              <Text
                style={[
                  styles.saveText,
                  { color: theme.primaryTextOnGold },
                ]}
              >
                {editingTransaction ? 'Save Changes' : `Add ${type === 'income' ? 'Income' : 'Expense'}`}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderCurve: 'continuous',
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
  },
  amountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  currencySign: {
    fontSize: 28,
    fontWeight: '700',
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  dateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  dateStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    width: 34,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '600',
    width: 105,
    textAlign: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  moreToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  moreToggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
  },
  deleteAction: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
