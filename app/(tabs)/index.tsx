import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputKeyPressEventData,
} from 'react-native';

import { Text, View } from '@/components/Themed';
import { isSupabaseConfigured } from '@/lib/supabase';
import { sendChatMessage } from '@/lib/todos';
import type { ChatMessage } from '@/types/todo';

const initialMessages: ChatMessage[] = [
  {
    id: 'welcome',
    role: 'assistant',
    content:
      'Tell me what to remember or what todo to add. For example: "Every time I add a cat todo, make it high priority" or "Add buy cat food tomorrow."',
    createdAt: new Date().toISOString(),
  },
];

type ChatKeyPressEvent = NativeSyntheticEvent<
  TextInputKeyPressEventData & {
    shiftKey?: boolean;
  }
>;

export default function ChatScreen() {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusText = useMemo(
    () =>
      isSupabaseConfigured
        ? 'Connected to Supabase. AI requests will call the ai-chat Edge Function.'
        : 'Demo mode. Add Supabase env vars to enable backend memory and OpenAI.',
    [],
  );

  async function handleSend() {
    const trimmedDraft = draft.trim();

    if (!trimmedDraft || isSending) {
      return;
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmedDraft,
      createdAt: new Date().toISOString(),
    };

    setDraft('');
    setError(null);
    setIsSending(true);
    setMessages((currentMessages) => [...currentMessages, userMessage]);

    try {
      const response = await sendChatMessage(trimmedDraft, [...messages, userMessage]);
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: response.assistantMessage,
        createdAt: new Date().toISOString(),
      };

      setMessages((currentMessages) => [...currentMessages, assistantMessage]);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Could not send message.');
    } finally {
      setIsSending(false);
    }
  }

  function handleInputKeyPress(event: ChatKeyPressEvent) {
    if (event.nativeEvent.key !== 'Enter' || event.nativeEvent.shiftKey) {
      return;
    }

    event.preventDefault();
    void handleSend();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>AI Assistant</Text>
        <Text style={styles.subtitle}>{statusText}</Text>
      </View>

      <FlatList
        contentContainerStyle={styles.messages}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.aiBubble]}>
            <Text style={styles.role}>{item.role === 'user' ? 'You' : 'BotBot'}</Text>
            <Text>{item.content}</Text>
          </View>
        )}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.composer}>
        <TextInput
          multiline
          onKeyPress={handleInputKeyPress}
          onChangeText={setDraft}
          placeholder="Ask the AI to add todos or remember rules..."
          style={styles.input}
          value={draft}
        />
        <Pressable
          disabled={!draft.trim() || isSending}
          onPress={handleSend}
          style={({ pressed }) => [
            styles.sendButton,
            (!draft.trim() || isSending) && styles.sendButtonDisabled,
            pressed && styles.sendButtonPressed,
          ]}>
          {isSending ? <ActivityIndicator color="#fff" /> : <Text style={styles.sendText}>Send</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  header: {
    gap: 8,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#667085',
    lineHeight: 20,
  },
  messages: {
    gap: 12,
    paddingBottom: 16,
  },
  bubble: {
    borderRadius: 18,
    gap: 4,
    maxWidth: '88%',
    padding: 14,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#eef4ff',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#dcfce7',
  },
  role: {
    color: '#475467',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  composer: {
    alignItems: 'flex-end',
    borderColor: '#d0d5dd',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 10,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 44,
    padding: 10,
  },
  sendButton: {
    alignItems: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 72,
    paddingHorizontal: 16,
  },
  sendButtonDisabled: {
    backgroundColor: '#98a2b3',
  },
  sendButtonPressed: {
    opacity: 0.8,
  },
  sendText: {
    color: '#fff',
    fontWeight: '700',
  },
  error: {
    color: '#b42318',
    marginBottom: 8,
  },
});
