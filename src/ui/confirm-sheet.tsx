import { StyleSheet, Text } from 'react-native';

import { theme } from '../theme/tokens';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';

type ConfirmSheetProps = {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  /** The confirmation destroys something. */
  danger?: boolean;
  /** Confirmed and under way: a spinner, and the sheet cannot be closed. */
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** A question before an action. A sheet, so that Android shows `danger` too. */
export function ConfirmSheet({
  title,
  body,
  confirmLabel,
  cancelLabel,
  closeLabel,
  danger = false,
  busy,
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  const cancel = () => {
    if (!busy) onCancel();
  };
  return (
    <BottomSheet closeLabel={closeLabel} onClose={cancel}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {body && <Text style={styles.body}>{body}</Text>}
      <Button
        variant={danger ? 'danger' : 'primary'}
        label={confirmLabel}
        busy={busy}
        onPress={onConfirm}
      />
      <Button
        variant="text"
        label={cancelLabel}
        disabled={busy}
        onPress={cancel}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    ...theme.type.headingM,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  body: {
    ...theme.type.bodyM,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
});
