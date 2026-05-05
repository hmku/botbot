import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type AiResult = {
  assistantMessage: string;
  todos: Array<{
    title: string;
    notes?: string;
    priority: 'high' | 'medium' | 'low';
    category?: string;
    dueAt?: string;
    reminderAt?: string;
  }>;
  rules: Array<{
    instruction: string;
  }>;
};

Deno.serve(async (request) => {
  const requestId = crypto.randomUUID();

  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { message, history = [] } = await request.json();
    log(requestId, 'request_received', {
      hasMessage: Boolean(message),
      historyLength: Array.isArray(history) ? history.length : 0,
    });

    const authorization = request.headers.get('Authorization') ?? '';
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      {
        global: {
          headers: { Authorization: authorization },
        },
      },
    );

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      log(requestId, 'auth_failed', { message: userError?.message });
      return json({ error: 'Authentication required.', requestId }, 401);
    }

    log(requestId, 'auth_ok', { userId: user.id });

    const { data: rules, error: rulesError } = await supabase
      .from('memory_rules')
      .select('instruction')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (rulesError) {
      throw rulesError;
    }

    log(requestId, 'rules_loaded', { count: rules?.length ?? 0 });

    const aiResult = await askOpenAi({
      message,
      history,
      rules: rules?.map((rule) => rule.instruction) ?? [],
      requestId,
    });

    log(requestId, 'openai_result_parsed', {
      todos: aiResult.todos.length,
      rules: aiResult.rules.length,
    });

    const insertedTodos = aiResult.todos.length
      ? await supabase
          .from('todos')
          .insert(
            aiResult.todos.map((todo) => ({
              user_id: user.id,
              title: todo.title,
              notes: todo.notes,
              priority: todo.priority,
              category: todo.category,
              due_at: todo.dueAt,
              reminder_at: todo.reminderAt,
            })),
          )
          .select('id,title,notes,priority,category,due_at,completed,created_at')
      : { data: [], error: null };

    if (insertedTodos.error) {
      throw insertedTodos.error;
    }

    log(requestId, 'todos_inserted', { count: insertedTodos.data.length });

    const insertedRules = aiResult.rules.length
      ? await supabase
          .from('memory_rules')
          .insert(
            aiResult.rules.map((rule) => ({
              user_id: user.id,
              instruction: rule.instruction,
            })),
          )
          .select('id,instruction,created_at')
      : { data: [], error: null };

    if (insertedRules.error) {
      throw insertedRules.error;
    }

    log(requestId, 'rules_inserted', { count: insertedRules.data.length });

    return json({
      assistantMessage: aiResult.assistantMessage,
      createdTodos: insertedTodos.data.map((todo) => ({
        id: todo.id,
        title: todo.title,
        notes: todo.notes ?? undefined,
        priority: todo.priority,
        category: todo.category ?? undefined,
        dueAt: todo.due_at ?? undefined,
        completed: todo.completed,
        createdAt: todo.created_at,
      })),
      createdRules: insertedRules.data.map((rule) => ({
        id: rule.id,
        instruction: rule.instruction,
        createdAt: rule.created_at,
      })),
    });
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error);
    console.error(`[ai-chat:${requestId}] failed`, { details });
    return json({ error: 'AI chat failed.', details, requestId }, 500);
  }
});

async function askOpenAi(input: {
  message: string;
  history: Array<{ role: 'assistant' | 'user'; content: string }>;
  rules: string[];
  requestId: string;
}): Promise<AiResult> {
  const apiKey = Deno.env.get('OPENAI_API_KEY');
  const model = Deno.env.get('OPENAI_MODEL') ?? 'gpt-4.1-mini';

  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured.');
  }

  log(input.requestId, 'openai_request_started', { model });

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: [
            'You manage todos and durable user rules for a reminder app.',
            'Apply existing rules before choosing priority/category.',
            'If the user gives a durable instruction about future behavior, add it to rules.',
            'Return strict JSON with assistantMessage, todos, and rules.',
            'Todo priorities must be high, medium, or low. Use ISO strings for dueAt/reminderAt.',
            `Existing rules: ${input.rules.length ? input.rules.join('\n- ') : 'none'}`,
          ].join('\n'),
        },
        ...input.history.map((item) => ({ role: item.role, content: item.content })),
        { role: 'user', content: input.message },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    log(input.requestId, 'openai_request_failed', {
      status: response.status,
      body,
    });
    throw new Error(`OpenAI request failed with ${response.status}: ${body}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('OpenAI returned an empty message.');
  }

  try {
    return JSON.parse(content) as AiResult;
  } catch {
    log(input.requestId, 'openai_json_parse_failed', { content });
    throw new Error(`OpenAI returned invalid JSON: ${content}`);
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function log(requestId: string, event: string, details: Record<string, unknown> = {}) {
  console.log(`[ai-chat:${requestId}] ${event}`, details);
}
