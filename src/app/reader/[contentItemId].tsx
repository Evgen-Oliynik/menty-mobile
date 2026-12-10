import { useLocalSearchParams } from 'expo-router';

import { Reader } from '../../reader/reader';

export default function ReaderRoute() {
  const { contentItemId } = useLocalSearchParams<{ contentItemId: string }>();
  return <Reader key={contentItemId} contentItemId={contentItemId} />;
}
