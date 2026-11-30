import { useSearchParams } from 'react-router-dom';
import { VoiceMode } from '../components/VoiceMode.tsx';

export function VoicePage() {
  const [searchParams] = useSearchParams();
  const initialTopic = searchParams.get('topic') ?? undefined;

  return <VoiceMode initialTopic={initialTopic} />;
}
