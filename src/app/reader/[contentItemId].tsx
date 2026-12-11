import { useLocalSearchParams } from 'expo-router';

import { Reader } from '../../reader/reader';

export default function ReaderRoute() {
  const { contentItemId, fromFeed } = useLocalSearchParams<{
    contentItemId: string;
    fromFeed?: string;
  }>();
  return (
    <Reader
      key={contentItemId}
      contentItemId={contentItemId}
      fromFeed={fromFeed === 'true'}
    />
  );
}
