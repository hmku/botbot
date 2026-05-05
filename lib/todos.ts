import { ensureAnonymousSession, supabase } from '@/lib/supabase';
import type { AiChatResponse, ChatMessage, MemoryRule, Priority, Todo } from '@/types/todo';

const priorityRank: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export const demoTodos: Todo[] = [
  {
    id: 'demo-1',
    title: 'Buy cat food',
    notes: 'Demo item showing the cat rule behavior.',
    priority: 'high',
    category: 'cats',
    dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    completed: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'demo-2',
    title: 'Plan weekly errands',
    priority: 'medium',
    completed: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'demo-3',
    title: 'Archive old notes',
    priority: 'low',
    completed: false,
    createdAt: new Date().toISOString(),
  },
];

export function sortTodosByPriority(todos: Todo[]) {
  return [...todos].sort((a, b) => {
    const byPriority = priorityRank[a.priority] - priorityRank[b.priority];

    if (byPriority !== 0) {
      return byPriority;
    }

    return new Date(a.dueAt ?? a.createdAt).getTime() - new Date(b.dueAt ?? b.createdAt).getTime();
  });
}

export async function fetchTodos(): Promise<Todo[]> {
  if (!supabase) {
    return sortTodosByPriority(demoTodos);
  }

  await ensureAnonymousSession();

  const { data, error } = await supabase
    .from('todos')
    .select('id,title,notes,priority,category,due_at,completed,created_at')
    .order('priority_rank')
    .order('due_at', { nullsFirst: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map((todo) => ({
    id: todo.id,
    title: todo.title,
    notes: todo.notes ?? undefined,
    priority: todo.priority,
    category: todo.category ?? undefined,
    dueAt: todo.due_at ?? undefined,
    completed: todo.completed,
    createdAt: todo.created_at,
  }));
}

export async function sendChatMessage(
  message: string,
  history: ChatMessage[],
): Promise<AiChatResponse> {
  if (!supabase) {
    return demoAiResponse(message);
  }

  await ensureAnonymousSession();

  const { data, error } = await supabase.functions.invoke<AiChatResponse>('ai-chat', {
    body: {
      message,
      history: history.slice(-12),
    },
  });

  if (error) {
    throw new Error(await getFunctionErrorMessage(error));
  }

  if (!data) {
    throw new Error('The AI function returned an empty response.');
  }

  return data;
}

async function getFunctionErrorMessage(error: unknown) {
  const functionError = error as {
    context?: {
      status?: number;
      text?: () => Promise<string>;
    };
    message?: string;
  };

  if (functionError.context?.text) {
    const body = await functionError.context.text();
    const status = functionError.context.status;

    try {
      const parsedBody = JSON.parse(body) as {
        error?: string;
        details?: string;
        requestId?: string;
      };

      return [
        parsedBody.error,
        parsedBody.details,
        parsedBody.requestId ? `Request ID: ${parsedBody.requestId}` : undefined,
      ]
        .filter(Boolean)
        .join('\n');
    } catch {
      return `AI function failed${status ? ` with status ${status}` : ''}: ${body}`;
    }
  }

  return functionError.message ?? 'AI function failed.';
}

function demoAiResponse(message: string): AiChatResponse {
  const now = new Date().toISOString();
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes('every time') || lowerMessage.includes('whenever')) {
    const rule: MemoryRule = {
      id: `demo-rule-${Date.now()}`,
      instruction: message,
      createdAt: now,
    };

    return {
      assistantMessage:
        'I saved that as a memory rule. Once Supabase and OpenAI are configured, future todo requests will use this rule automatically.',
      createdTodos: [],
      createdRules: [rule],
    };
  }

  const priority: Priority = lowerMessage.includes('cat') ? 'high' : 'medium';
  const todo: Todo = {
    id: `demo-todo-${Date.now()}`,
    title: message.replace(/^add\s+/i, '').trim() || 'Untitled todo',
    priority,
    category: lowerMessage.includes('cat') ? 'cats' : undefined,
    completed: false,
    createdAt: now,
  };

  demoTodos.push(todo);

  return {
    assistantMessage: `Added "${todo.title}" as a ${priority} priority todo${
      todo.category ? ` in ${todo.category}` : ''
    }.`,
    createdTodos: [todo],
    createdRules: [],
  };
}
