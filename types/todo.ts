export type Priority = 'high' | 'medium' | 'low';

export type Todo = {
  id: string;
  title: string;
  notes?: string;
  priority: Priority;
  category?: string;
  dueAt?: string;
  completed: boolean;
  createdAt: string;
};

export type MemoryRule = {
  id: string;
  instruction: string;
  createdAt: string;
};

export type ChatMessage = {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  createdAt: string;
};

export type AiChatResponse = {
  assistantMessage: string;
  createdTodos: Todo[];
  createdRules: MemoryRule[];
};
