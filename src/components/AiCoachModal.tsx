import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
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
import { useExpenses } from '../context/ExpenseContext';
import {
  AiChatAction,
  AiChatMessage,
  DEFAULT_AI_PROMPTS,
  generateAiCoachReply,
} from '../utils/aiCoach';
import { SheetHandle } from './SheetHandle';

interface AiCoachModalProps {
  visible: boolean;
  initialPrompt?: string | null;
  onClose: () => void;
  onNavigateTab: (tab: 'home' | 'transactions' | 'emis' | 'analytics' | 'settings') => void;
  onQuickAddSalary: () => void;
  onQuickAddExpense: () => void;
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

  const welcomeMessage = useMemo<AiChatMessage>(() => {
    const initial = generateAiCoachReply('summary overview', data, selectedMonth);
    return {
      id: 'ai-welcome',
      role: 'assistant',
      text:
        `Hi! I'm XTrack AI — your private, offline financial coach.\n\n` +
        initial.text,
      highlights: initial.highlights,
      followUps: DEFAULT_AI_PROMPTS.slice(0, 3),
      createdAt: new Date().toISOString(),
    };
  }, [data, selectedMonth]);

  const [messages, setMessages] = useState<AiChatMessage[]>([welcomeMessage]);

  useEffect(() => {
    if (!visible) return;
    setMessages((prev) => (prev.length <= 1 ? [welcomeMessage] : prev));
  }, [visible, welcomeMessage]);

  const sendPrompt = (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    const userMsg: AiChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    const reply = generateAiCoachReply(trimmed, data, selectedMonth);
    const botMsg: AiChatMessage = {
      id: `bot-${Date.now() + 1}`,
      role: 'assistant',
      ...reply,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  };

  useEffect(() => {
    if (visible && initialPrompt && initialPrompt.trim()) {
      sendPrompt(initialPrompt);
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
    return theme.primaryBright;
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
            { backgroundColor: theme.surface, borderColor: theme.glassBorder },
          ]}
        >
          <SheetHandle theme={theme} />

          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.aiAvatar,
                  { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
                ]}
              >
                <MaterialCommunityIcons
                  name="robot-happy-outline"
                  size={20}
                  color={theme.primaryBright}
                />
              </View>
              <View>
                <View style={styles.titleRow}>
                  <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
                    XTrack AI Coach
                  </Text>
                  <View style={[styles.privacyBadge, { backgroundColor: theme.incomeSoft }]}>
                    <Text style={[styles.privacyText, { color: theme.income }]}>
                      On-Device
                    </Text>
                  </View>
                </View>
                <Text style={[styles.headerSub, { color: theme.textMuted }]}>
                  Zero data leaves your phone · $0 cost
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <MaterialCommunityIcons name="close" size={23} color={theme.textSecondary} />
            </Pressable>
          </View>

          {/* Chat Feed */}
          <ScrollView
            ref={scrollRef}
            style={styles.feed}
            contentContainerStyle={styles.feedContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <View
                  key={msg.id}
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
                            backgroundColor: theme.primarySoft,
                            borderColor: theme.borderGold,
                          }
                        : {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: theme.border,
                          },
                    ]}
                  >
                    <Text style={[styles.bubbleText, { color: theme.textPrimary }]}>
                      {msg.text}
                    </Text>

                    {msg.highlights && msg.highlights.length > 0 && (
                      <View style={styles.highlightsRow}>
                        {msg.highlights.map((h, i) => (
                          <View
                            key={`${msg.id}-h-${i}`}
                            style={[
                              styles.highlightTile,
                              { backgroundColor: theme.background, borderColor: theme.border },
                            ]}
                          >
                            <Text style={[styles.hLabel, { color: theme.textMuted }]}>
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
                          { backgroundColor: theme.primary },
                        ]}
                      >
                        <Text
                          style={[
                            styles.actionPillText,
                            { color: theme.primaryTextOnGold },
                          ]}
                        >
                          {msg.action.label}
                        </Text>
                        <MaterialCommunityIcons
                          name="arrow-right"
                          size={14}
                          color={theme.primaryTextOnGold}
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
                          onPress={() => sendPrompt(prompt)}
                          style={[
                            styles.followUpChip,
                            { backgroundColor: theme.background, borderColor: theme.border },
                          ]}
                        >
                          <Text style={[styles.followUpText, { color: theme.primaryBright }]}>
                            {prompt}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  )}
                </View>
              );
            })}
          </ScrollView>

          {/* Quick Prompt Strip */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.quickBar, { borderTopColor: theme.border }]}
            contentContainerStyle={styles.quickBarContent}
          >
            {DEFAULT_AI_PROMPTS.map((q) => (
              <Pressable
                key={q}
                onPress={() => sendPrompt(q)}
                style={[
                  styles.quickChip,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.quickChipText, { color: theme.textSecondary }]}>
                  {q}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Composer */}
          <View style={[styles.composer, { borderTopColor: theme.border }]}>
            <TextInput
              value={input}
              onChangeText={setInput}
              onSubmitEditing={() => sendPrompt(input)}
              placeholder="Ask about EMIs, double-pay, salary, budget..."
              placeholderTextColor={theme.textMuted}
              returnKeyType="send"
              style={[
                styles.composerInput,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />
            <Pressable
              accessibilityLabel="Send message to XTrack AI"
              onPress={() => sendPrompt(input)}
              style={[styles.sendBtn, { backgroundColor: theme.primary }]}
            >
              <MaterialCommunityIcons
                name="send"
                size={18}
                color={theme.primaryTextOnGold}
              />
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
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '88%',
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
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  aiAvatar: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  privacyBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  privacyText: {
    fontSize: 10,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 1,
  },
  feed: {
    flex: 1,
  },
  feedContent: {
    padding: 16,
    gap: 14,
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
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  bubbleText: {
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  highlightsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  highlightTile: {
    minWidth: 90,
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  hLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  hVal: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  actionPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  followUpsRow: {
    gap: 7,
    paddingRight: 12,
  },
  followUpChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  followUpText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  quickBar: {
    maxHeight: 46,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  quickBarContent: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  quickChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  composerInput: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
