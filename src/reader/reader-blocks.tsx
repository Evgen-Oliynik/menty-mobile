import * as WebBrowser from 'expo-web-browser';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, type TextStyle, View } from 'react-native';

import type { ContentResponse, ReaderSpan } from '../api/generated/model';
import { theme } from '../theme/tokens';

type Block = ContentResponse['blocks'][number];

const scaled = (style: TextStyle, scale: number): TextStyle => ({
  ...style,
  fontSize: style.fontSize! * scale,
  lineHeight: style.lineHeight! * scale,
});

/** A custom font has a family per weight and slant: Android ignores the rest. */
function spanFont({ bold, italic }: ReaderSpan): TextStyle | null {
  const { regular, semibold } = theme.font.sans;
  if (italic) return { fontFamily: `${bold ? semibold : regular}_Italic` };
  return bold ? { fontFamily: semibold } : null;
}

function Spans({ spans }: { spans: ReaderSpan[] }) {
  return spans.map((span, index) => {
    const { href } = span;
    return (
      <Text
        key={index}
        accessibilityRole={href ? 'link' : undefined}
        // It rejects when a browser is already open, or for a link it can't
        // open (`mailto:`): there is nothing to do then.
        onPress={
          href
            ? () => void WebBrowser.openBrowserAsync(href).catch(() => {})
            : undefined
        }
        style={[spanFont(span), href ? styles.link : null]}
      >
        {span.text}
      </Text>
    );
  });
}

function ImageBlock({
  url,
  alt,
  caption,
  scale,
}: {
  url: string;
  alt?: string;
  caption?: string;
  scale: number;
}) {
  // The image's own shape, once it is known.
  const [ratio, setRatio] = useState(16 / 9);
  return (
    <View style={styles.figure}>
      <Image
        testID="block-image"
        accessible={Boolean(alt)}
        accessibilityLabel={alt}
        source={{ uri: url }}
        onLoad={({ nativeEvent: { source } }) => {
          if (source.width && source.height) {
            setRatio(source.width / source.height);
          }
        }}
        style={[styles.image, { aspectRatio: ratio }]}
      />
      {caption ? (
        <Text style={[styles.caption, scaled(theme.type.bodyS, scale)]}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

function BlockView({ block, scale }: { block: Block; scale: number }) {
  const { t } = useTranslation();
  const body = [styles.text, scaled(theme.type.bodyM, scale)];
  // The generated `type` is one enum per block, which narrows by `in` as well.
  if (block.type === 'image') return <ImageBlock {...block} scale={scale} />;
  if (block.type === 'list') {
    return (
      <View style={styles.list}>
        {block.items.map((item, index) => (
          <View key={index} style={styles.item}>
            <Text style={body}>
              {block.ordered
                ? t('reader.number', { number: index + 1 })
                : t('reader.bullet')}
            </Text>
            <Text style={[body, styles.itemText]}>
              <Spans spans={item} />
            </Text>
          </View>
        ))}
      </View>
    );
  }
  if (block.type === 'quote') {
    return (
      <View testID="quote" style={styles.quote}>
        <Text style={body}>
          <Spans spans={block.spans} />
        </Text>
      </View>
    );
  }
  if (block.type === 'heading') {
    const type = block.level === 2 ? theme.type.headingL : theme.type.headingM;
    return (
      <Text
        accessibilityRole="header"
        style={[styles.text, scaled(type, scale)]}
      >
        <Spans spans={block.spans} />
      </Text>
    );
  }
  // An item without a summary has an empty excerpt.
  if (block.spans.length === 0) return null;
  return (
    <Text style={body}>
      <Spans spans={block.spans} />
    </Text>
  );
}

/** The article's body. Memoised: scrolling must not draw it again. */
export const ReaderBlocks = memo(function ReaderBlocks({
  blocks,
  scale,
}: {
  blocks: Block[];
  scale: number;
}) {
  return blocks.map((block, index) => (
    <BlockView key={index} block={block} scale={scale} />
  ));
});

const styles = StyleSheet.create({
  text: { color: theme.color.text.primary },
  link: { color: theme.color.text.brand, textDecorationLine: 'underline' },
  figure: { gap: theme.space.xs },
  image: {
    width: '100%',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.bg.surface,
  },
  caption: { color: theme.color.text.secondary },
  list: { gap: theme.space.xs },
  item: { flexDirection: 'row', gap: theme.space.sm },
  itemText: { flex: 1 },
  quote: {
    padding: theme.space.md,
    borderLeftWidth: 3,
    borderLeftColor: theme.color.bg.brand,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
});
