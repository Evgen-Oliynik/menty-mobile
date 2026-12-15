import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  meControllerDelete,
  useAuthControllerSessions,
  useSettingsControllerGet,
} from '../api/generated/endpoints';
import { signOut, startOver } from '../auth/start-over';
import { useMe } from '../auth/use-me';
import { usePlayer } from '../player/player';
import { useSaveSettings } from '../shell/use-save-settings';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { ConfirmSheet } from '../ui/confirm-sheet';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  HeadphonesIcon,
  LogOutIcon,
  PhoneIcon,
  TrashIcon,
} from '../ui/icons';
import { Screen } from '../ui/screen';

const LENGTHS = [5, 15, 30] as const;
const STEP_MINUTES = 5;

const pad = (n: number) => String(n).padStart(2, '0');

/** `HH:MM` to a Date today (the picker only reads the clock part). */
function toDate(time: string) {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(h, m, 0, 0);
  return date;
}

/** A Date to `HH:MM`, rounded to the 5-minute step the server accepts. */
function toTime(date: Date) {
  const total =
    Math.round((date.getHours() * 60 + date.getMinutes()) / STEP_MINUTES) *
    STEP_MINUTES;
  const wrapped = total % (24 * 60);
  return `${pad(Math.floor(wrapped / 60))}:${pad(wrapped % 60)}`;
}

function Row({
  icon,
  label,
  value,
  onPress,
  danger = false,
  chevron = true,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onPress: () => void;
  danger?: boolean;
  /** Off for a row that opens nothing. */
  chevron?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      style={styles.row}
    >
      {icon}
      <Text style={[styles.rowLabel, danger && styles.rowDanger]}>{label}</Text>
      {value && <Text style={styles.rowValue}>{value}</Text>}
      {chevron && (
        <ChevronRightIcon color={theme.color.icon.primary} size={18} />
      )}
    </Pressable>
  );
}

export default function Settings() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data, isError, isFetching, refetch } = useSettingsControllerGet();
  const { save, failed } = useSaveSettings();
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<Date>();
  const queryClient = useQueryClient();
  const { reset: resetPlayer } = usePlayer();
  const signedIn = useMe().data?.isAnonymous === false;
  const sessions = useAuthControllerSessions({ query: { enabled: signedIn } });
  const [asking, setAsking] = useState<'signOut' | 'delete'>();
  const [leaving, setLeaving] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  const confirmSignOut = () => {
    setLeaving(true);
    void signOut(queryClient, resetPlayer);
  };

  const confirmDelete = async () => {
    setLeaving(true);
    try {
      await meControllerDelete();
    } catch {
      setLeaving(false);
      setAsking(undefined);
      setDeleteFailed(true);
      return;
    }
    await startOver(queryClient, resetPlayer);
  };

  const answersSummary = () => {
    const { goal, hardest, format } = data!.answersSummary;
    const parts = {
      hardest: t(`settings.hardest.${hardest}`),
      format: t(`settings.format.${format}`),
    };
    return goal === 'not_sure'
      ? t('settings.summary', parts)
      : t('settings.summaryWithGoal', {
          ...parts,
          goal: t(`quiz.q4.options.${goal}`),
        });
  };

  const closePicker = (commit: boolean) => {
    setPicking(false);
    if (commit && draft && data) {
      const time = toTime(draft);
      if (time !== data.deliveryTime) save({ deliveryTime: time });
    }
    setDraft(undefined);
  };

  const onPicked = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') {
      setPicking(false);
      if (event.type === 'set' && date) {
        const time = toTime(date);
        if (data && time !== data.deliveryTime) save({ deliveryTime: time });
      }
    } else if (date) {
      setDraft(date);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.back')}
          hitSlop={theme.space.xs}
          onPress={() => router.back()}
          style={styles.back}
        >
          <ChevronLeftIcon color={theme.color.icon.primary} size={20} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          {t('settings.title')}
        </Text>
        <View style={styles.back} />
      </View>

      {data ? (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.section}>{t('settings.feedSection')}</Text>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('settings.feedLength')}</Text>
            <View accessibilityRole="radiogroup" style={styles.segments}>
              {LENGTHS.map((minutes) => {
                const selected = data.feedMinutes === minutes;
                return (
                  <Pressable
                    key={minutes}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, checked: selected }}
                    onPress={() => {
                      if (!selected) save({ feedMinutes: minutes });
                    }}
                    style={[styles.segment, selected && styles.segmentOn]}
                  >
                    <Text
                      style={[
                        styles.segmentLabel,
                        selected && styles.segmentLabelOn,
                      ]}
                    >
                      {t('settings.minutes', { count: minutes })}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Row
              icon={<ClockIcon color={theme.color.icon.primary} size={20} />}
              label={t('settings.readyAt')}
              value={data.deliveryTime}
              onPress={() => {
                setDraft(toDate(data.deliveryTime));
                setPicking(true);
              }}
            />
            {picking && (
              <View>
                <DateTimePicker
                  testID="time-picker"
                  mode="time"
                  display={Platform.OS === 'android' ? 'default' : 'spinner'}
                  is24Hour
                  minuteInterval={STEP_MINUTES}
                  value={draft ?? toDate(data.deliveryTime)}
                  onChange={onPicked}
                  themeVariant="dark"
                />
                {Platform.OS !== 'android' && (
                  <Button
                    variant="secondary"
                    label={t('settings.timeDone')}
                    onPress={() => closePicker(true)}
                  />
                )}
              </View>
            )}
            <Row
              icon={
                <HeadphonesIcon color={theme.color.icon.primary} size={20} />
              }
              label={t('settings.yourAnswers')}
              value={answersSummary()}
              onPress={() => router.push('/quiz/q1_drains')}
            />
          </View>
          <Text style={styles.explanation}>
            {t('settings.explanation', {
              time: data.deliveryTime,
              minutes: data.feedMinutes,
            })}
          </Text>
          {failed && (
            <Text accessibilityRole="alert" style={styles.explanation}>
              {t('settings.saveError')}
            </Text>
          )}

          <Text style={styles.section}>{t('settings.privacySection')}</Text>
          <View style={styles.card}>
            {signedIn && (
              <Row
                icon={<PhoneIcon color={theme.color.icon.primary} size={20} />}
                label={t('settings.devices')}
                value={
                  Array.isArray(sessions.data)
                    ? String(sessions.data.length)
                    : undefined
                }
                onPress={() => router.push('/devices')}
              />
            )}
            <Row
              danger
              icon={<TrashIcon color={theme.color.text.danger} size={20} />}
              label={t('settings.deleteAccount')}
              onPress={() => {
                setDeleteFailed(false);
                setAsking('delete');
              }}
            />
          </View>
          {deleteFailed && (
            <Text accessibilityRole="alert" style={styles.explanation}>
              {t('settings.deleteConfirm.error')}
            </Text>
          )}
          {signedIn && (
            <View style={styles.card}>
              <Row
                chevron={false}
                icon={<LogOutIcon color={theme.color.icon.primary} size={20} />}
                label={t('settings.signOut')}
                onPress={() => setAsking('signOut')}
              />
            </View>
          )}
        </ScrollView>
      ) : (
        <View style={styles.waiting}>
          {isError && !isFetching ? (
            <>
              <Text accessibilityRole="alert" style={styles.explanation}>
                {t('settings.loadError')}
              </Text>
              <Button
                variant="secondary"
                label={t('settings.retry')}
                onPress={() => void refetch()}
              />
            </>
          ) : (
            <ActivityIndicator color={theme.color.action.primary} />
          )}
        </View>
      )}
      {asking === 'signOut' && (
        <ConfirmSheet
          title={t('settings.signOutConfirm.title')}
          confirmLabel={t('settings.signOutConfirm.confirm')}
          cancelLabel={t('settings.cancel')}
          closeLabel={t('settings.close')}
          busy={leaving}
          onConfirm={confirmSignOut}
          onCancel={() => setAsking(undefined)}
        />
      )}
      {asking === 'delete' && (
        <ConfirmSheet
          danger
          title={t('settings.deleteConfirm.title')}
          body={t('settings.deleteConfirm.body')}
          confirmLabel={t('settings.deleteConfirm.confirm')}
          cancelLabel={t('settings.cancel')}
          closeLabel={t('settings.close')}
          busy={leaving}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setAsking(undefined)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.space.xs,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.color.glass.fillStrong,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
  },
  title: { ...theme.type.headingM, color: theme.color.text.primary },
  content: { gap: theme.space.sm, paddingVertical: theme.space.md },
  section: { ...theme.type.bodyS, color: theme.color.text.secondary },
  card: {
    gap: theme.space.sm,
    padding: theme.space.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  cardTitle: { ...theme.type.bodyM, color: theme.color.text.primary },
  segments: {
    flexDirection: 'row',
    padding: theme.space['2xs'],
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.full,
  },
  segmentOn: { backgroundColor: theme.color.bg.brand },
  segmentLabel: { ...theme.type.labelM, color: theme.color.text.primary },
  segmentLabelOn: { color: theme.color.text.onBrand },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: 44,
  },
  // A long value wraps; the label keeps its width.
  rowLabel: {
    ...theme.type.bodyM,
    flexGrow: 1,
    color: theme.color.text.primary,
  },
  rowDanger: { color: theme.color.text.danger },
  rowValue: {
    ...theme.type.bodyM,
    flexShrink: 1,
    textAlign: 'right',
    color: theme.color.text.secondary,
  },
  explanation: { ...theme.type.bodyS, color: theme.color.text.secondary },
  waiting: { flex: 1, justifyContent: 'center', gap: theme.space.md },
});
