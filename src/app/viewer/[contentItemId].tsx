import { useLocalSearchParams } from 'expo-router';

import { Viewer } from '../../viewer/viewer';

export default function ViewerRoute() {
  const { contentItemId } = useLocalSearchParams<{ contentItemId: string }>();
  return <Viewer key={contentItemId} contentItemId={contentItemId} />;
}
