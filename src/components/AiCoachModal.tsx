import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { useExpenses } from '../context/ExpenseContext';
import {
  AiChatAction,
  AiChatHighlight,
  DEFAULT_AI_PROMPTS,
  generateAiCoachReply,
} from '../utils/aiCoach';
import { calculateAggregateEmiStats } from '../utils/emi';
import { calculateMonthlySummary } from '../utils/finance';
import { formatCurrency, formatMonthLabel } from '../utils/format';
import { askAiCoachWithLiveGemini } from '../utils/geminiClient';
import { FadeSlideView, PulseDot, ScalePressable } from './Motion';
import { SheetHandle } from './SheetHandle';

interface AiCoachModalProps {
  visible: boolean;
  initialPrompt?: string | null;
  onClose: () => void;
  onNavigateTab: (tab: 'home' | 'transactions' | 'emis' | 'analytics' | 'settings') => void;
  onQuickAddSalary: () => void;
  onQuickAddExpense: () => void;
}

interface UiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  provider?: 'gemini' | 'local';
  fallbackReason?: string;
  highlights?: AiChatHighlight[];
  followUps?: string[];
  action?: AiChatAction;
  createdAt: string;
}

export const AiCoachModal: React.FC<AiCoachModalProps> = ({
  visible,
  initialPrompt,
  onClose,
  onNavigateTab,
  onQuickAddSalary,
  onQuickAddExpense,
}) => {
  const { data, selectedMonth, theme } = useExpenses();
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);

  const primaryTone = theme.isDark ? theme.primaryBright : theme.primary;
  const currency = data.settings.currency;

  const snapshotStats = useMemo(() => {
    const sum = calculateMonthlySummary(data.transactions, selectedMonth);
    const emi = calculateAggregateEmiStats(data.emis);
    return {
      net: sum.net,
      activeEmis: emi.activeCount,
    };
  }, [data.transactions, data.emis, selectedMonth]);

  const welcomeMessage = useMemo<UiChatMessage>(() => {
    const initial = generateAiCoachReply('summary overview', data, selectedMonth);
    return {
      id: 'ai-welcome',
      role: 'assistant',
      provider: 'gemini',
      text:
        `Hi! I'm XTrack AI Coach powered by Gemini — connected to your live salary, expenses, and EMIs.\n\n` +
        initial.text,
      highlights: initial.highlights,
      followUps: DEFAULT_AI_PROMPTS.slice(0, 3),
      createdAt: new Date().toISOString(),
    };
  }, [data, selectedMonth]);

  const [messages, setMessages] = useState<UiChatMessage[]>([welcomeMessage]);
  const messagesRef = useRef<UiChatMessage[]>(messages);
  messagesRef.current = messages;

  useEffect(() => {
    if (!visible) return;
    setMessages((prev) => (prev.length <= 1 ? [welcomeMessage] : prev));
  }, [visible, welcomeMessage]);

  const sendPrompt = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isThinking) return;

    const historySnapshot = messagesRef.current
      .filter((m) => m.id !== 'ai-welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: UiChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);

    const result = await askAiCoachWithLiveGemini({
      question: trimmed,
      history: historySnapshot,
      data,
      monthKey: selectedMonth,
    });

    const botMsg: UiChatMessage = {
      id: `bot-${Date.now() + 1}`,
      role: 'assistant',
      provider: result.provider,
      fallbackReason: result.fallbackReason,
      text: result.text,
      highlights: result.highlights,
      followUps: result.followUps,
      action: result.action,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, botMsg]);
    setIsThinking(false);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  };

  useEffect(() => {
    if (visible && initialPrompt && initialPrompt.trim()) {
      void sendPrompt(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialPrompt]);

  const handleAction = (action: AiChatAction) => {
    onClose();
    if (action.kind === 'navigate' && action.tab) {
      onNavigateTab(action.tab);
    } else if (action.kind === 'add_salary') {
      onQuickAddSalary();
    } else if (action.kind === 'add_expense') {
      onQuickAddExpense();
    }
  };

  const highlightToneColor = (tone?: 'gold' | 'green' | 'red') => {
    if (tone === 'green') return theme.income;
    if (tone === 'red') return theme.expense;
    return primaryTone;
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.background, borderColor: theme.border },
          ]}
        >
          <SheetHandle theme={theme} />

          {/* Header */}
          <View
            style={[
              styles.header,
              { backgroundColor: theme.surface, borderBottomColor: theme.border },
            ]}
          >
            <View style={styles.headerLeft}>
              <Pressable
                accessibilityLabel="Back"
                onPress={onClose}
                style={[
                  styles.backBtn,
                  { backgroundColor: theme.surfaceLow, borderColor: theme.border },
                ]}
              >
                <MaterialCommunityIcons name="arrow-left" size={18} color={theme.textPrimary} />
              </Pressable>
              <View>
                <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
                  XTrack AI Coach
                </Text>
                <Text style={[styles.headerSub, { color: theme.textSecondary }]}>
                  Context: {formatMonthLabel(selectedMonth, false)}
                </Text>
              </View>
            </View>

            <View style={[styles.geminiBadge, { backgroundColor: theme.incomeSoft }]}>
              <PulseDot color={theme.incomeBadgeText} size={6} />
              <Text style={[styles.geminiBadgeText, { color: theme.incomeBadgeText }]}>
                Live Gemini
              </Text>
            </View>
          </View>

          {/* Chat Feed */}
          <ScrollView
            ref={scrollRef}
            style={styles.feed}
            contentContainerStyle={styles.feedContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Vault Snapshot Strip */}
            <View
              style={[
                styles.snapshotStrip,
                { backgroundColor: theme.surfaceLow, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.snapshotLabel, { color: theme.textSecondary }]}>
                Vault snapshot synced
              </Text>
              <Text style={[styles.snapshotValue, { color: theme.textPrimary }]}>
                {formatCurrency(snapshotStats.net, currency)} left · {snapshotStats.activeEmis} EMI
                {snapshotStats.activeEmis === 1 ? '' : 's'}
              </Text>
            </View>

            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <FadeSlideView
                  key={msg.id}
                  duration={210}
                  offset={10}
                  style={[
                    styles.bubbleWrap,
                    isUser ? styles.userAlign : styles.botAlign,
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      isUser
                        ? {
                            backgroundColor: theme.primary,
                            borderColor: theme.primary,
                          }
                        : {
                            backgroundColor: theme.surface,
                            borderColor: theme.border,
                          },
                    ]}
                  >
                    {!isUser && (
                      <View style={styles.botHeader}>
                        <View
                          style={[
                            styles.botIconCircle,
                            { backgroundColor: theme.surfaceVariant },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="creation"
                            size={14}
                            color={primaryTone}
                          />
                        </View>
                        <Text style={[styles.botLabel, { color: theme.textPrimary }]}>
                          {msg.provider === 'local' ? 'Offline Engine' : 'XTrack AI'}
                        </Text>
                      </View>
                    )}

                    {!isUser && msg.fallbackReason && (
                      <Text style={[styles.fallbackNote, { color: theme.warning }]}>
                        {msg.fallbackReason}
                      </Text>
                    )}

                    <Text
                      style={[
                        styles.bubbleText,
                        { color: isUser ? '#FFFFFF' : theme.textPrimary },
                      ]}
                    >
                      {msg.text}
                    </Text>

                    {msg.highlights && msg.highlights.length > 0 && (
                      <View style={styles.highlightsRow}>
                        {msg.highlights.map((h, i) => (
                          <View
                            key={`${msg.id}-h-${i}`}
                            style={[
                              styles.highlightTile,
                              { backgroundColor: theme.surfaceLow, borderColor: theme.border },
                            ]}
                          >
                            <Text style={[styles.hLabel, { color: theme.textSecondary }]}>
                              {h.label}
                            </Text>
                            <Text
                              style={[
                                styles.hVal,
                                { color: highlightToneColor(h.tone) },
                              ]}
                            >
                              {h.value}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {msg.action && (
                      <Pressable
                        onPress={() => handleAction(msg.action!)}
                        style={[
                          styles.actionPill,
                          { backgroundColor: theme.surfaceVariant },
                        ]}
                      >
                        <Text style={[styles.actionPillText, { color: primaryTone }]}>
                          {msg.action.label}
                        </Text>
                        <MaterialCommunityIcons
                          name="arrow-right"
                          size={14}
                          color={primaryTone}
                        />
                      </Pressable>
                    )}
                  </View>

                  {!isUser && msg.followUps && msg.followUps.length > 0 && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.followUpsRow}
                    >
                      {msg.followUps.map((prompt) => (
                        <Pressable
                          key={`${msg.id}-${prompt}`}
                          onPress={() => void sendPrompt(prompt)}
                          style={[
                            styles.followUpChip,
                            { backgroundColor: theme.surface, borderColor: theme.border },
                          ]}
                        >
                          <Text style={[styles.followUpText, { color: primaryTone }]}>
                            {prompt}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  )}
                </FadeSlideView>
              );
            })}

            {isThinking && (
              <View style={[styles.bubbleWrap, styles.botAlign]}>
                <View
                  style={[
                    styles.thinkingBubble,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <ActivityIndicator size="small" color={primaryTone} />
                  <Text style={[styles.thinkingText, { color: theme.textSecondary }]}>
                    Thinking with Gemini...
                  </Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Suggested Prompts + Composer */}
          <View
            style={[
              styles.footerWrap,
              { backgroundColor: theme.surface, borderTopColor: theme.border },
            ]}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickBarContent}
            >
              {DEFAULT_AI_PROMPTS.map((q) => (
                <Pressable
                  key={q}
                  onPress={() => void sendPrompt(q)}
                  style={[
                    styles.quickChip,
                    { backgroundColor: theme.surfaceLow, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.quickChipText, { color: theme.textSecondary }]}>
                    {q}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.composer}>
              <TextInput
                value={input}
                onChangeText={setInput}
                onSubmitEditing={() => void sendPrompt(input)}
                placeholder="Ask about salary, EMIs, or spending..."
                placeholderTextColor={theme.textMuted}
                returnKeyType="send"
                style={[
                  styles.composerInput,
                  {
                    backgroundColor: theme.surfaceLow,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
              />
              <ScalePressable
                accessibilityLabel="Send message to XTrack AI"
                scaleTo={0.9}
                disabled={isThinking}
                onPress={() => void sendPrompt(input)}
                style={[
                  styles.sendBtn,
                  { backgroundColor: theme.primary, opacity: isThinking ? 0.6 : 1 },
                ]}
              >
                <MaterialCommunityIcons name="arrow-up" size={20} color="#FFFFFF" />
              </ScalePressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '90%',
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderCurve: 'continuous',
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  geminiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  geminiBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  feed: {
    flex: 1,
  },
  feedContent: {
    padding: 16,
    gap: 14,
  },
  snapshotStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
  },
  snapshotLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  snapshotValue: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bubbleWrap: {
    gap: 8,
  },
  userAlign: {
    alignItems: 'flex-end',
  },
  botAlign: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '92%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  botHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  fallbackNote: {
    fontSize: 11,
    fontWeight: '600',
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  highlightsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  highlightTile: {
    minWidth: '46%',
    flexGrow: 1,
    borderRadius: 8,
    borderWidth: 1,
    padding: 10,
    gap: 2,
  },
  hLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  hVal: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actionPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  actionPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  followUpsRow: {
    gap: 6,
  },
  followUpChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  followUpText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  thinkingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  thinkingText: {
    fontSize: 13,
    fontWeight: '500',
  },
  footerWrap: {
    borderTopWidth: 1,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 10,
  },
  quickBarContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  composerInput: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
