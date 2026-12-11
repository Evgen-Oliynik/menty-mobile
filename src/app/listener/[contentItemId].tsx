import { useLocalSearchParams } from 'expo-router';

import { Listener } from '../../player/listener';

export default function ListenerRoute() {
  const { contentItemId } = useLocalSearchParams<{ contentItemId: string }>();
  return <Listener key={contentItemId} contentItemId={contentItemId} />;
}
