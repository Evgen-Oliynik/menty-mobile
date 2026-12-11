import { useLocalSearchParams } from 'expo-router';

import { Viewer } from '../../viewer/viewer';

export default function ViewerRoute() {
  const { contentItemId, fromFeed } = useLocalSearchParams<{
    contentItemId: string;
    fromFeed?: string;
  }>();
  return (
    <Viewer
      key={contentItemId}
      contentItemId={contentItemId}
      fromFeed={fromFeed === 'true'}
    />
  );
}
