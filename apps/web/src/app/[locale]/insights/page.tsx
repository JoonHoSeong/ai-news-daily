// /insights → /c/INSIGHTS 리다이렉트 (호환용)
import { redirect } from 'next/navigation';

export default async function InsightsRedirect({ params }: { params: { locale: string } }) {
  redirect(`/${params.locale}/c/INSIGHTS`);
}
