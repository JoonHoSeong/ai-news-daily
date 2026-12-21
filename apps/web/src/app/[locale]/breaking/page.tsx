import { LiveNews, selection, type NewsProps } from '@/components/LiveNews';

export function generateMetadata(props: NewsProps) {
  return { title: selection(props).title };
}

export default function BreakingPage(props: NewsProps) {
  return <LiveNews {...props} breaking />;
}
