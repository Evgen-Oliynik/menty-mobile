import { useLocalSearchParams } from 'expo-router';

import { Listener } from '../../player/listener';

export default function ListenerRoute() {
  const { contentItemId, fromFeed } = useLocalSearchParams<{
    contentItemId: string;
    fromFeed?: string;
  }>();
  return (
    <Listener
      key={contentItemId}
      contentItemId={contentItemId}
      fromFeed={fromFeed === 'true'}
    />
  );
}
