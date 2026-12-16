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
import { CURRENCIES } from '../constants/categories';
import { useExpenses } from '../context/ExpenseContext';
import { EmiLoan } from '../types/expense';
import { calculateEmiSummary } from '../utils/emi';
import { formatCurrency, toDateISO } from '../utils/format';
import { SheetHandle } from './SheetHandle';

interface AddEmiModalProps {
  visible: boolean;
  editingEmi: EmiLoan | null;
  onClose: () => void;
}

const MONTH_PRESETS = [6, 12, 24, 36, 60, 120, 180, 240];
const YEAR_PRESETS = [1, 3, 5, 10, 15, 20, 25, 30];

type TenureUnit = 'months' | 'years';

function formatTenureConversion(months: number): string {
  if (!Number.isFinite(months) || months <= 0) return '';
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  if (yrs === 0) return `${months} month${months === 1 ? '' : 's'}`;
  if (rem === 0) return `${yrs} year${yrs === 1 ? '' : 's'} (${months} months)`;
  return `${yrs}y ${rem}m (${months} months)`;
}

export const AddEmiModal: React.FC<AddEmiModalProps> = ({
  visible,
  editingEmi,
  onClose,
}) => {
  const { data, theme, addEmi, updateEmi, deleteEmi } = useExpenses();

  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [principalText, setPrincipalText] = useState('');
  const [rateText, setRateText] = useState('9.5');
  const [tenureUnit, setTenureUnit] = useState<TenureUnit>('months');
  const [tenureText, setTenureText] = useState('12');
  const [paidText, setPaidText] = useState('0');
  const [dueDayText, setDueDayText] = useState('5');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (editingEmi) {
      setName(editingEmi.name);
      setLender(editingEmi.lender ?? '');
      setPrincipalText(String(editingEmi.principal));
      setRateText(String(editingEmi.annualInterestRate));
      if (editingEmi.tenureMonths >= 24 && editingEmi.tenureMonths % 12 === 0) {
        setTenureUnit('years');
        setTenureText(String(editingEmi.tenureMonths / 12));
      } else {
        setTenureUnit('months');
        setTenureText(String(editingEmi.tenureMonths));
      }
      setPaidText(String(editingEmi.paidInstallments));
      setDueDayText(String(editingEmi.dueDayOfMonth));
    } else {
      setName('');
      setLender('');
      setPrincipalText('');
      setRateText('9.5');
      setTenureUnit('months');
      setTenureText('12');
      setPaidText('0');
      setDueDayText('5');
    }
  }, [visible, editingEmi]);

  const resolvedTenureMonths = useMemo(() => {
    const raw = Number.parseFloat(tenureText.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return tenureUnit === 'years' ? Math.round(raw * 12) : Math.round(raw);
  }, [tenureText, tenureUnit]);

  const handleSwitchTenureUnit = (nextUnit: TenureUnit) => {
    if (nextUnit === tenureUnit) return;
    const raw = Number.parseFloat(tenureText.replace(/[^0-9.]/g, ''));
    if (Number.isFinite(raw) && raw > 0) {
      if (nextUnit === 'years') {
        const yrs = Math.round((raw / 12) * 10) / 10;
        setTenureText(String(yrs));
      } else {
        setTenureText(String(Math.round(raw * 12)));
      }
    }
    setTenureUnit(nextUnit);
  };

  const preview = useMemo(() => {
    const p = Number.parseFloat(principalText.replace(/[^0-9.]/g, '')) || 0;
    const r = Number.parseFloat(rateText.replace(/[^0-9.]/g, '')) || 0;
    const n = resolvedTenureMonths;
    const paid = Number.parseInt(paidText.replace(/[^0-9]/g, ''), 10) || 0;
    if (p <= 0 || n <= 0) return null;
    return calculateEmiSummary({
      id: 'preview',
      name: 'Preview',
      principal: p,
      annualInterestRate: Math.max(0, r),
      tenureMonths: Math.min(480, n),
      paidInstallments: Math.min(paid, n),
      startDateISO: toDateISO(new Date()),
      dueDayOfMonth: 5,
      createdAt: '',
    });
  }, [principalText, rateText, resolvedTenureMonths, paidText]);

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter a loan or EMI name (e.g., Car Loan, Phone EMI).');
      return;
    }

    const principal = Number.parseFloat(principalText.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(principal) || principal <= 0) {
      setError('Enter a valid loan principal greater than 0.');
      return;
    }

    const rate = Number.parseFloat(rateText.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      setError('Interest rate must be between 0% and 100% p.a.');
      return;
    }

    const tenure = resolvedTenureMonths;
    if (!Number.isFinite(tenure) || tenure <= 0 || tenure > 480) {
      setError('Tenure must be between 1 month and 40 years (480 months).');
      return;
    }

    const paidRaw = Number.parseInt(paidText.replace(/[^0-9]/g, ''), 10);
    const paidInstallments = Number.isFinite(paidRaw)
      ? Math.min(Math.max(0, paidRaw), tenure)
      : 0;

    const dueRaw = Number.parseInt(dueDayText.replace(/[^0-9]/g, ''), 10);
    const dueDayOfMonth = Number.isFinite(dueRaw)
      ? Math.min(Math.max(1, dueRaw), 28)
      : 5;

    const payload = {
      name: trimmedName,
      lender: lender.trim() ? lender.trim() : undefined,
      principal: Math.round(principal * 100) / 100,
      annualInterestRate: Math.round(rate * 100) / 100,
      tenureMonths: tenure,
      paidInstallments,
      startDateISO: editingEmi?.startDateISO ?? toDateISO(new Date()),
      dueDayOfMonth,
    };

    if (editingEmi) {
      updateEmi(editingEmi.id, payload);
    } else {
      addEmi(payload);
    }
    onClose();
  };

  const currency = data.settings.currency;
  const currencySymbol = CURRENCIES[currency]?.symbol ?? '₹';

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
              {editingEmi ? 'Edit EMI / Loan' : 'Add EMI / Loan'}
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
            {error && (
              <View style={[styles.errorBanner, { backgroundColor: theme.expenseSoft }]}>
                <MaterialCommunityIcons name="alert-circle-outline" size={16} color={theme.expense} />
                <Text style={[styles.errorText, { color: theme.expense }]}>{error}</Text>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Loan / Item Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g., Home Loan, Car Loan, Laptop EMI"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Bank / Lender (optional)</Text>
              <TextInput
                value={lender}
                onChangeText={setLender}
                placeholder="e.g., HDFC Bank, SBI, ICICI"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                ]}
              />
            </View>

            <View style={styles.twoCol}>
              <View style={[styles.fieldGroup, { flex: 1.3 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  Loan Amount ({currencySymbol})
                </Text>
                <TextInput
                  value={principalText}
                  onChangeText={setPrincipalText}
                  placeholder="500000"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                  ]}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  Interest (% p.a.)
                </Text>
                <TextInput
                  value={rateText}
                  onChangeText={setRateText}
                  placeholder="9.5"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                  ]}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.tenureHeaderRow}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  Loan Tenure ({tenureUnit === 'years' ? 'Years' : 'Months'})
                </Text>
                <View
                  style={[
                    styles.unitToggle,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}
                >
                  {(['years', 'months'] as TenureUnit[]).map((unit) => {
                    const active = tenureUnit === unit;
                    return (
                      <Pressable
                        key={unit}
                        onPress={() => handleSwitchTenureUnit(unit)}
                        style={[
                          styles.unitBtn,
                          active && { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
                        ]}
                      >
                        <Text
                          style={[
                            styles.unitBtnText,
                            { color: active ? theme.primaryBright : theme.textMuted },
                          ]}
                        >
                          {unit === 'years' ? 'Years' : 'Months'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.presetRow}>
                {(tenureUnit === 'years' ? YEAR_PRESETS : MONTH_PRESETS).map((val) => {
                  const active = tenureText === String(val);
                  return (
                    <Pressable
                      key={val}
                      onPress={() => setTenureText(String(val))}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.background,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          { color: active ? theme.primaryBright : theme.textSecondary },
                        ]}
                      >
                        {tenureUnit === 'years' ? `${val}y` : `${val}m`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={tenureText}
                onChangeText={setTenureText}
                placeholder={
                  tenureUnit === 'years'
                    ? 'Enter years (e.g., 19)'
                    : 'Enter months (e.g., 228)'
                }
                placeholderTextColor={theme.textMuted}
                keyboardType={tenureUnit === 'years' ? 'decimal-pad' : 'number-pad'}
                style={[
                  styles.input,
                  { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                ]}
              />

              {resolvedTenureMonths > 0 && (
                <Text style={[styles.tenureHint, { color: theme.primaryBright }]}>
                  = {formatTenureConversion(resolvedTenureMonths)}
                </Text>
              )}
            </View>

            <View style={styles.twoCol}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  EMIs Already Paid
                </Text>
                <TextInput
                  value={paidText}
                  onChangeText={setPaidText}
                  placeholder="0"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="number-pad"
                  style={[
                    styles.input,
                    { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                  ]}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  Due Day (1-28)
                </Text>
                <TextInput
                  value={dueDayText}
                  onChangeText={setDueDayText}
                  placeholder="5"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="number-pad"
                  style={[
                    styles.input,
                    { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                  ]}
                />
              </View>
            </View>

            {/* Live EMI & Interest Calculator Preview */}
            {preview && (
              <View
                style={[
                  styles.previewCard,
                  { backgroundColor: theme.primarySoft, borderColor: theme.primary },
                ]}
              >
                <View style={styles.previewRow}>
                  <Text style={[styles.previewLabel, { color: theme.textSecondary }]}>
                    Monthly EMI
                  </Text>
                  <Text style={[styles.previewEmi, { color: theme.primary }]}>
                    {formatCurrency(preview.monthlyEmi, currency)}/mo
                  </Text>
                </View>
                <View style={styles.previewSubRow}>
                  <View>
                    <Text style={[styles.previewSubLabel, { color: theme.textMuted }]}>
                      Total Interest
                    </Text>
                    <Text style={[styles.previewSubVal, { color: theme.expense }]}>
                      {formatCurrency(preview.totalInterest, currency)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.previewSubLabel, { color: theme.textMuted }]}>
                      Total Payable
                    </Text>
                    <Text style={[styles.previewSubVal, { color: theme.textPrimary }]}>
                      {formatCurrency(preview.totalPayable, currency)}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            {editingEmi && (
              <Pressable
                onPress={() => {
                  deleteEmi(editingEmi.id);
                  onClose();
                }}
                style={[styles.deleteAction, { backgroundColor: theme.expenseSoft }]}
              >
                <MaterialCommunityIcons name="trash-can-outline" size={20} color={theme.expense} />
              </Pressable>
            )}
            <Pressable
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.saveText, { color: theme.primaryTextOnGold }]}>
                {editingEmi ? 'Save EMI' : 'Add EMI'}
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
    gap: 14,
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
    flex: 1,
  },
  fieldGroup: {
    gap: 6,
  },
  tenureHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  unitToggle: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  unitBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  unitBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  tenureHint: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 15,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 4,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
  },
  previewCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  previewEmi: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  previewSubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  previewSubLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  previewSubVal: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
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
