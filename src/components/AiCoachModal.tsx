import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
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
import { askAiCoachWithOptionalGemini } from '../utils/geminiClient';
import { getGeminiApiKey, saveGeminiApiKey } from '../utils/security';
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
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [showKeySetup, setShowKeySetup] = useState(false);
  const [inlineKeyInput, setInlineKeyInput] = useState('');

  const welcomeMessage = useMemo<UiChatMessage>(() => {
    const initial = generateAiCoachReply('summary overview', data, selectedMonth);
    return {
      id: 'ai-welcome',
      role: 'assistant',
      provider: 'local',
      text:
        `Hi! I'm XTrack AI — connected to your live salary, expenses, and EMIs.\n\n` +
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
    void getGeminiApiKey().then((k) => {
      const has = Boolean(k && k.trim());
      setHasGeminiKey(has);
      if (has) setShowKeySetup(false);
    });
  }, [visible, welcomeMessage]);

  const handleSaveInlineKey = async () => {
    const trimmed = inlineKeyInput.trim();
    if (!trimmed) return;
    await saveGeminiApiKey(trimmed);
    setHasGeminiKey(true);
    setShowKeySetup(false);
    setInlineKeyInput('');
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-${Date.now()}`,
        role: 'assistant',
        provider: 'gemini',
        text: 'Google Gemini key saved on this device! Ask me anything now—I will answer using live Gemini 2.5 Flash grounded in your XTrack vault.',
        createdAt: new Date().toISOString(),
      },
    ]);
  };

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

    const savedKey = await getGeminiApiKey();
    setHasGeminiKey(Boolean(savedKey && savedKey.trim()));

    const result = await askAiCoachWithOptionalGemini({
      question: trimmed,
      history: historySnapshot,
      data,
      monthKey: selectedMonth,
      apiKey: savedKey,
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
                  <Pressable
                    onPress={() => setShowKeySetup((v) => !v)}
                    style={[
                      styles.privacyBadge,
                      {
                        backgroundColor: hasGeminiKey
                          ? theme.incomeSoft
                          : theme.primarySoft,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.privacyText,
                        {
                          color: hasGeminiKey ? theme.income : theme.primaryBright,
                        },
                      ]}
                    >
                      {hasGeminiKey ? 'Gemini Live' : 'Set Gemini Key'}
                    </Text>
                  </Pressable>
                </View>
                <Text style={[styles.headerSub, { color: theme.textMuted }]}>
                  {hasGeminiKey
                    ? 'Powered by live Google Gemini (+ offline fallback)'
                    : 'Offline fallback active · Tap "Set Gemini Key" to connect AI'}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <MaterialCommunityIcons name="close" size={23} color={theme.textSecondary} />
            </Pressable>
          </View>

          {showKeySetup && (
            <View
              style={[
                styles.keySetupBar,
                { backgroundColor: theme.surfaceElevated, borderBottomColor: theme.border },
              ]}
            >
              <View style={styles.keySetupTop}>
                <Text style={[styles.keySetupTitle, { color: theme.textPrimary }]}>
                  Connect Real Google Gemini ($0 Free Key)
                </Text>
                <Pressable
                  onPress={() => void Linking.openURL('https://aistudio.google.com/apikey')}
                >
                  <Text style={[styles.keySetupLink, { color: theme.primaryBright }]}>
                    Get Key →
                  </Text>
                </Pressable>
              </View>
              <View style={styles.keyInputRow}>
                <TextInput
                  value={inlineKeyInput}
                  onChangeText={setInlineKeyInput}
                  placeholder="Paste AIzaSy... Gemini API key"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.keyInput,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => void handleSaveInlineKey()}
                  style={[styles.keySaveBtn, { backgroundColor: theme.primary }]}
                >
                  <Text style={[styles.keySaveText, { color: theme.primaryTextOnGold }]}>
                    Connect
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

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
                    {!isUser && msg.fallbackReason && (
                      <Text style={[styles.fallbackNote, { color: theme.warning }]}>
                        {msg.fallbackReason}
                      </Text>
                    )}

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
                          onPress={() => void sendPrompt(prompt)}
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

            {isThinking && (
              <View style={[styles.bubbleWrap, styles.botAlign]}>
                <View
                  style={[
                    styles.thinkingBubble,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                  ]}
                >
                  <ActivityIndicator size="small" color={theme.primaryBright} />
                  <Text style={[styles.thinkingText, { color: theme.textSecondary }]}>
                    {hasGeminiKey ? 'Thinking with Gemini...' : 'Calculating...'}
                  </Text>
                </View>
              </View>
            )}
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
                onPress={() => void sendPrompt(q)}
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
              onSubmitEditing={() => void sendPrompt(input)}
              placeholder={
                hasGeminiKey
                  ? 'Ask Gemini anything about your money or EMIs...'
                  : 'Ask about EMIs, double-pay, salary, budget...'
              }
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
              disabled={isThinking}
              onPress={() => void sendPrompt(input)}
              style={[
                styles.sendBtn,
                { backgroundColor: theme.primary, opacity: isThinking ? 0.6 : 1 },
              ]}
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
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderCurve: 'continuous',
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  keySetupBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  keySetupTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  keySetupTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  keySetupLink: {
    fontSize: 12,
    fontWeight: '800',
  },
  keyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  keyInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  keySaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  keySaveText: {
    fontSize: 12,
    fontWeight: '800',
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
    flex: 1,
    paddingRight: 8,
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
  fallbackNote: {
    fontSize: 11,
    fontWeight: '700',
  },
  bubbleText: {
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  thinkingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  thinkingText: {
    fontSize: 12.5,
    fontWeight: '600',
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
