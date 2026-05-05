# BotBot

BotBot is an AI-powered reminders and todos app built with Expo, so it can run on iOS, Android, and the web from the same React Native codebase.

## What Is Included

- A `Chat` tab where the user can ask the AI to add todos or remember future rules.
- A `Todos` tab that displays todos sorted by priority and then due date.
- Supabase client wiring for backend storage and Edge Functions.
- A Supabase SQL schema for todos and durable AI memory rules.
- A starter `ai-chat` Edge Function that keeps the OpenAI API key on the backend.

The app runs in demo mode until Supabase environment variables are configured.

## Run The App

```bash
npm install
npm run web
```

For native development:

```bash
npm run android
npm run ios
```

## Configure Supabase

1. Create a Supabase project.
2. Enable anonymous sign-ins in Supabase: `Authentication` -> `Sign In / Providers` -> `Anonymous Sign-Ins`.
3. Apply `supabase/schema.sql` in the SQL editor or through the Supabase CLI.
4. Copy `.env.example` to `.env` and fill in:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
5. Deploy the function in `supabase/functions/ai-chat`.
6. Set function secrets:

```bash
supabase secrets set OPENAI_API_KEY=sk-...
supabase secrets set OPENAI_MODEL=gpt-4.1-mini
```

## AI Flow

The app automatically creates an anonymous Supabase session before loading todos or sending chat messages. The app sends chat messages to the Supabase `ai-chat` Edge Function. The function:

1. Authenticates the user.
2. Loads that user's saved memory rules.
3. Sends the latest message, recent chat history, and memory rules to OpenAI.
4. Stores any new todos or rules in Supabase.
5. Returns the assistant response and created records to the app.

The intended rule behavior is durable. For example, if the user says, "Every time I add a todo about my cats, make it high priority," the rule is stored in `memory_rules` and included in future AI requests.

## Next Build Steps

- Add Supabase Auth screens so todos and memory rules are tied to real users.
- Add todo completion/edit/delete actions.
- Add push notification registration and reminder scheduling.
- Add a rules management screen so users can review and delete remembered instructions.
