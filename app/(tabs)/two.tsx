import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fetchTodos, sortTodosByPriority } from '@/lib/todos';
import type { Todo } from '@/types/todo';

const priorityColors = {
  high: '#dc2626',
  medium: '#d97706',
  low: '#16a34a',
};

export default function TodosScreen() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTodos = useCallback(() => {
    let isMounted = true;

    setIsLoading(true);
    setError(null);

    fetchTodos()
      .then((loadedTodos) => {
        if (isMounted) {
          setTodos(sortTodosByPriority(loadedTodos));
        }
      })
      .catch((caughtError) => {
        if (isMounted) {
          setError(caughtError instanceof Error ? caughtError.message : 'Could not load todos.');
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useFocusEffect(loadTodos);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Todos</Text>
        <Text style={styles.subtitle}>Sorted by priority, then by due date when one exists.</Text>
      </View>

      {isLoading ? <ActivityIndicator /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        contentContainerStyle={styles.list}
        data={todos}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={!isLoading ? <Text>No todos yet. Add one from the chat tab.</Text> : null}
        renderItem={({ item }) => (
          <View style={styles.todoCard}>
            <View style={styles.todoTopLine}>
              <Text style={styles.todoTitle}>{item.title}</Text>
              <View style={[styles.priorityPill, { backgroundColor: priorityColors[item.priority] }]}>
                <Text style={styles.priorityText}>{item.priority}</Text>
              </View>
            </View>

            {item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}

            <View style={styles.metaRow}>
              {item.category ? <Text style={styles.meta}>Category: {item.category}</Text> : null}
              {item.dueAt ? <Text style={styles.meta}>Due: {formatDate(item.dueAt)}</Text> : null}
            </View>
          </View>
        )}
      />
    </View>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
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
  },
  list: {
    gap: 12,
    paddingBottom: 24,
  },
  todoCard: {
    backgroundColor: '#fff',
    borderColor: '#eaecf0',
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
    padding: 16,
    shadowColor: '#101828',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
  },
  todoTopLine: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  todoTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  priorityPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  priorityText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  notes: {
    color: '#475467',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  meta: {
    color: '#667085',
    fontSize: 13,
  },
  error: {
    color: '#b42318',
    marginBottom: 8,
  },
});
