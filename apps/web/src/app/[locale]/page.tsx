import { LiveNews, buildNewsMetadata, type NewsProps } from '@/components/LiveNews';

export function generateMetadata(props: NewsProps) {
  return buildNewsMetadata(props);
}

export default function HomePage(props: NewsProps) {
  return <LiveNews {...props} />;
}
