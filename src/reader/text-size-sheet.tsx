import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { UpdateSettingsRequestReaderTextScale as TextScale } from '../api/generated/model';
import { theme } from '../theme/tokens';
import { BottomSheet } from '../ui/bottom-sheet';

const sizes = [
  { scale: 0.875, name: 'small' },
  { scale: 1, name: 'default' },
  { scale: 1.125, name: 'large' },
  { scale: 1.25, name: 'extraLarge' },
] as const;

type TextSizeSheetProps = {
  value: TextScale;
  /** Why the last choice was undone. It shows here, as the sheet covers the screen. */
  error?: string;
  onChange: (scale: TextScale) => void;
  onClose: () => void;
};

export function TextSizeSheet({
  value,
  error,
  onChange,
  onClose,
}: TextSizeSheetProps) {
  const { t } = useTranslation();

  return (
    <BottomSheet closeLabel={t('reader.textSize.close')} onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('reader.textSize.title')}
      </Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {sizes.map(({ scale, name }) => {
          const selected = scale === value;
          return (
            <Pressable
              key={scale}
              accessibilityRole="radio"
              accessibilityLabel={t(`reader.textSize.${name}`)}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => {
                if (!selected) onChange(scale);
              }}
              style={[styles.option, selected && styles.optionOn]}
            >
              <Text
                style={[
                  styles.sample,
                  { fontSize: theme.type.bodyM.fontSize * scale },
                  selected && styles.sampleOn,
                ]}
              >
                {t('reader.textSize.sample')}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...theme.type.headingM, color: theme.color.text.primary },
  error: { ...theme.type.bodyS, color: theme.color.text.secondary },
  options: { flexDirection: 'row', gap: theme.space.xs },
  option: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.action.secondary,
  },
  optionOn: { backgroundColor: theme.color.action.primary },
  sample: {
    fontFamily: theme.font.sans.medium,
    color: theme.color.text.primary,
  },
  sampleOn: { color: theme.color.text.onBrand },
});
