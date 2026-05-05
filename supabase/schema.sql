create type public.todo_priority as enum ('high', 'medium', 'low');

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text,
  priority public.todo_priority not null default 'medium',
  priority_rank integer generated always as (
    case priority
      when 'high' then 0
      when 'medium' then 1
      when 'low' then 2
    end
  ) stored,
  category text,
  due_at timestamptz,
  reminder_at timestamptz,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.memory_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  instruction text not null,
  created_at timestamptz not null default now()
);

alter table public.todos enable row level security;
alter table public.memory_rules enable row level security;

create policy "Users can read their todos"
  on public.todos for select
  using (auth.uid() = user_id);

create policy "Users can insert their todos"
  on public.todos for insert
  with check (auth.uid() = user_id);

create policy "Users can update their todos"
  on public.todos for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their todos"
  on public.todos for delete
  using (auth.uid() = user_id);

create policy "Users can read their memory rules"
  on public.memory_rules for select
  using (auth.uid() = user_id);

create policy "Users can insert their memory rules"
  on public.memory_rules for insert
  with check (auth.uid() = user_id);

create index todos_user_priority_due_idx on public.todos (user_id, priority_rank, due_at);
create index memory_rules_user_created_idx on public.memory_rules (user_id, created_at desc);
