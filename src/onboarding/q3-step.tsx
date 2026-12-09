import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { useTopicsControllerList } from '../api/generated/endpoints';
import type { OnboardingAnswers, TopicResponse } from '../api/generated/model';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { AnswerStep, useSaveAnswer } from './answer-step';
import { CHILD_SIZE, layoutBubbles, PARENT_SIZE } from './q3-layout';
import { TopicBubble } from './topic-bubble';

const NOT_SURE = 'not_sure';

type StepLayout = {
  stepKey: 'q3_topics';
  title: string;
  subtitle: string;
};

export function Q3Step({ answer }: { answer: OnboardingAnswers['q3_topics'] }) {
  const { t } = useTranslation();
  const { data, isError, isFetching, refetch } = useTopicsControllerList();
  const { save, saving, failed } = useSaveAnswer('q3_topics');

  const layout = {
    stepKey: 'q3_topics',
    title: t('quiz.q3.title'),
    subtitle: t('quiz.q3.subtitle'),
  } as const;

  if (!data) {
    return (
      <AnswerStep
        {...layout}
        saving={false}
        failed={false}
        nextDisabled
        onNext={() => {}}
      >
        <View style={styles.waiting}>
          {isError && !isFetching ? (
            <>
              <Text accessibilityRole="alert" style={styles.error}>
                {t('quiz.loadError')}
              </Text>
              <Button
                variant="secondary"
                label={t('quiz.retry')}
                onPress={() => void refetch()}
              />
            </>
          ) : (
            <ActivityIndicator color={theme.color.action.primary} />
          )}
        </View>
      </AnswerStep>
    );
  }

  return (
    <Bubbles
      topics={data}
      answer={answer}
      layout={layout}
      save={save}
      saving={saving}
      failed={failed}
    />
  );
}

function Bubbles({
  topics,
  answer,
  layout,
  save,
  saving,
  failed,
}: {
  topics: TopicResponse[];
  answer: OnboardingAnswers['q3_topics'];
  layout: StepLayout;
  save: ReturnType<typeof useSaveAnswer<'q3_topics'>>['save'];
  saving: boolean;
  failed: boolean;
}) {
  const { t } = useTranslation();
  const { width: screenWidth } = useWindowDimensions();
  const width = screenWidth - theme.layout.gutter * 2;

  // In pick order. Parents and subtopics share the list.
  const [picked, setPicked] = useState<string[]>(() => {
    if (!answer) return [];
    if ('notSure' in answer) return [NOT_SURE];
    // Keep only what is visible: a known parent, or a subtopic whose parent is
    // also saved. Order is kept.
    const saved = new Set(answer.topicIds);
    const visible = new Set(
      topics.flatMap((p) =>
        saved.has(p.id) ? [p.id, ...p.subtopics.map((s) => s.id)] : [],
      ),
    );
    return answer.topicIds.filter((id) => visible.has(id));
  });

  const toggle = (id: string, subtopicIds: string[] = []) =>
    setPicked((current) => {
      if (current.includes(id)) {
        // Deselecting a parent hides its subtopics and deselects them.
        return current.filter((p) => p !== id && !subtopicIds.includes(p));
      }
      // "Not sure" is exclusive, both ways.
      if (id === NOT_SURE) return [id];
      return [...current.filter((p) => p !== NOT_SURE), id];
    });

  const bubbles = topics.flatMap((parent) => [
    { id: parent.id, size: PARENT_SIZE },
    ...(picked.includes(parent.id)
      ? parent.subtopics.map((s) => ({ id: s.id, size: CHILD_SIZE }))
      : []),
  ]);
  const { placed, height } = layoutBubbles(bubbles, width);
  const at = new Map(placed.map((p) => [p.id, p]));
  const notSure = picked.includes(NOT_SURE);

  return (
    <AnswerStep
      {...layout}
      saving={saving}
      failed={failed}
      nextDisabled={picked.length === 0}
      onNext={() => save(notSure ? { notSure: true } : { topicIds: picked })}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={{ width, height }}>
          {topics.map((parent) => {
            const spot = at.get(parent.id);
            return (
              <View key={parent.id}>
                {spot && (
                  <TopicBubble
                    name={parent.name}
                    iconUrl={parent.iconUrl}
                    size={spot.size}
                    x={spot.x}
                    y={spot.y}
                    selected={picked.includes(parent.id)}
                    onPress={() =>
                      toggle(
                        parent.id,
                        parent.subtopics.map((s) => s.id),
                      )
                    }
                  />
                )}
                {picked.includes(parent.id) &&
                  parent.subtopics.map((sub) => {
                    const subSpot = at.get(sub.id);
                    return (
                      subSpot && (
                        <TopicBubble
                          key={sub.id}
                          name={sub.name}
                          size={subSpot.size}
                          x={subSpot.x}
                          y={subSpot.y}
                          selected={picked.includes(sub.id)}
                          onPress={() => toggle(sub.id)}
                        />
                      )
                    );
                  })}
              </View>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={t('quiz.q3.notSure')}
          accessibilityState={{ selected: notSure, checked: notSure }}
          onPress={() => toggle(NOT_SURE)}
          style={[styles.notSure, notSure && styles.notSureSelected]}
        >
          <Text
            style={[styles.notSureText, notSure && styles.notSureTextSelected]}
          >
            {t('quiz.q3.notSure')}
          </Text>
        </Pressable>
      </ScrollView>
    </AnswerStep>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    gap: theme.space.xl,
    paddingBottom: theme.space.md,
  },
  waiting: { flexGrow: 1, justifyContent: 'center', gap: theme.space.md },
  error: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
  notSure: {
    paddingHorizontal: theme.space.xl,
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  notSureSelected: { backgroundColor: theme.color.bg.brand },
  notSureText: { ...theme.type.labelM, color: theme.color.text.primary },
  notSureTextSelected: { color: theme.color.text.onBrand },
});
