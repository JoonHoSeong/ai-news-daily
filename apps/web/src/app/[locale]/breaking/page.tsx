import { LiveNews, buildNewsMetadata, type NewsProps } from '@/components/LiveNews';

export function generateMetadata(props: NewsProps) {
  return buildNewsMetadata(props, { breaking: true });
}

export default function BreakingPage(props: NewsProps) {
  return <LiveNews {...props} breaking />;
}
