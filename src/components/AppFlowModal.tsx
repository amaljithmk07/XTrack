import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useExpenses } from '../context/ExpenseContext';
import { SheetHandle } from './SheetHandle';

interface AppFlowModalProps {
  visible: boolean;
  onClose: () => void;
  onQuickAddSalary: () => void;
  onQuickAddExpense: () => void;
  onNavigateTab: (tab: 'home' | 'transactions' | 'emis' | 'analytics' | 'settings') => void;
}

const FLOW_STEPS: {
  step: string;
  title: string;
  desc: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  actionLabel: string;
  actionType: 'salary' | 'expense' | 'emis' | 'analytics' | 'settings';
}[] = [
  {
    step: '01',
    title: 'Add Your Monthly Salary',
    desc: 'Log your take-home salary or freelance income once a month. XTrack uses this to compute your safe daily spend limit.',
    icon: 'briefcase-outline',
    actionLabel: 'Add Salary',
    actionType: 'salary',
  },
  {
    step: '02',
    title: 'Record Daily Spends & EMIs',
    desc: 'Use the gold + button for daily expenses, and add active loans under EMIs with their interest rate (% p.a.).',
    icon: 'calendar-clock',
    actionLabel: 'Open EMIs',
    actionType: 'emis',
  },
  {
    step: '03',
    title: 'Follow Insights & 50/30/20 Coach',
    desc: 'See Needs vs. Wants vs. Savings, category charts, and personalized tips on what to trim or prepay.',
    icon: 'chart-arc',
    actionLabel: 'View Insights',
    actionType: 'analytics',
  },
  {
    step: '04',
    title: 'Lock Your Vault & Export Backups',
    desc: 'Set a PIN/Password (and Fingerprint on Android APK) and export CSV backups anytime from Settings.',
    icon: 'shield-lock',
    actionLabel: 'Open Settings',
    actionType: 'settings',
  },
];

export const AppFlowModal: React.FC<AppFlowModalProps> = ({
  visible,
  onClose,
  onQuickAddSalary,
  onQuickAddExpense,
  onNavigateTab,
}) => {
  const { theme } = useExpenses();

  const handleAction = (actionType: (typeof FLOW_STEPS)[number]['actionType']) => {
    onClose();
    if (actionType === 'salary') {
      onQuickAddSalary();
    } else if (actionType === 'expense') {
      onQuickAddExpense();
    } else {
      onNavigateTab(actionType);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, borderColor: theme.glassBorder },
          ]}
        >
          <SheetHandle theme={theme} />
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerTitleWrap}>
              <MaterialCommunityIcons
                name="compass-outline"
                size={20}
                color={theme.primaryBright}
              />
              <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
                How XTrack Works
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <MaterialCommunityIcons name="close" size={22} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <Text style={[styles.intro, { color: theme.textSecondary }]}>
              Follow these 4 steps so XTrack can calculate your safe daily budget, EMI load, and 50/30/20 savings advice—all offline on your device.
            </Text>

            {FLOW_STEPS.map((item, idx) => (
              <View key={item.step} style={styles.stepWrapper}>
                <View
                  style={[
                    styles.stepCard,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}
                >
                  <View style={styles.stepTop}>
                    <View
                      style={[
                        styles.stepNum,
                        { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
                      ]}
                    >
                      <Text style={[styles.stepNumText, { color: theme.primaryBright }]}>
                        {item.step}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.stepTitle, { color: theme.textPrimary }]}>
                        {item.title}
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={20}
                      color={theme.primary}
                    />
                  </View>

                  <Text style={[styles.stepDesc, { color: theme.textSecondary }]}>
                    {item.desc}
                  </Text>

                  <Pressable
                    onPress={() => handleAction(item.actionType)}
                    style={[
                      styles.stepBtn,
                      { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
                    ]}
                  >
                    <Text style={[styles.stepBtnText, { color: theme.primaryBright }]}>
                      {item.actionLabel}
                    </Text>
                    <MaterialCommunityIcons
                      name="arrow-right"
                      size={14}
                      color={theme.primaryBright}
                    />
                  </Pressable>
                </View>

                {idx < FLOW_STEPS.length - 1 && (
                  <View style={styles.connector}>
                    <View style={[styles.connectorLine, { backgroundColor: theme.borderGold }]} />
                  </View>
                )}
              </View>
            ))}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Pressable
              onPress={onClose}
              style={[styles.doneBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.doneText, { color: theme.primaryTextOnGold }]}>
                Got It
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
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
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    padding: 20,
    gap: 4,
  },
  intro: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  stepWrapper: {
    alignItems: 'stretch',
  },
  stepCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  stepTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepNum: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  stepNumText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  stepDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  stepBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 2,
  },
  stepBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  connector: {
    alignItems: 'center',
    height: 14,
  },
  connectorLine: {
    width: 1.5,
    height: '100%',
    opacity: 0.55,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  doneBtn: {
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
