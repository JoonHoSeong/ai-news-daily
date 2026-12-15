// =============================================================================
// AI News Daily - Email Subscribe Component
// =============================================================================

'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Check, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const subscribeSchema = z.object({
  email: z.string().email({ message: '유효한 이메일 주소를 입력해주세요.' }),
  frequency: z.enum(['DAILY', 'WEEKLY', 'BREAKING', 'MONTHLY']).default('DAILY'),
  categories: z.array(z.string()).default([]),
  locale: z.enum(['ko', 'en']).default('ko'),
});

type SubscribeForm = z.infer<typeof subscribeSchema>;

interface EmailSubscribeProps {
  locale: 'ko' | 'en';
  variant?: 'inline' | 'card' | 'footer';
}

const frequencyOptions = [
  { value: 'DAILY', label: { ko: '매일 아침 (오전 7시)', en: 'Daily Morning (7 AM)' } },
  { value: 'WEEKLY', label: { ko: '주간 인사이트 (월요일)', en: 'Weekly Insights (Monday)' } },
  { value: 'BREAKING', label: { ko: '속보 알림', en: 'Breaking Alerts' } },
  { value: 'MONTHLY', label: { ko: '월간 브리핑 (매월 1일)', en: 'Monthly Briefing (1st)' } },
];

const categoryOptions = [
  { value: 'TODAY', label: { ko: '오늘 소식', en: "Today's Stories" } },
  { value: 'YOUTUBE', label: { ko: '유튜브 화제', en: 'Trending on YouTube' } },
  { value: 'FEATURES', label: { ko: '특집', en: 'Features' } },
  { value: 'MARKETS', label: { ko: '경제와 AI', en: 'AI & Markets' } },
  { value: 'OTHER', label: { ko: '그 밖의 AI 뉴스', en: 'Other AI News' } },
  { value: 'INSIGHTS', label: { ko: 'AI 인사이트', en: 'AI Insights' } },
];

export function EmailSubscribe({ locale, variant = 'card' }: EmailSubscribeProps) {
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SubscribeForm>({
    resolver: zodResolver(subscribeSchema),
    defaultValues: {
      frequency: 'DAILY',
      categories: [],
      locale,
    },
  });

  const selectedCategories = watch('categories');

  const onSubmit = async (data: SubscribeForm) => {
    setStatus('submitting');
    setErrorMessage('');

    try {
      const response = await fetch(`/${locale}/api/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || '구독 신청에 실패했습니다.');
      }

      setStatus('success');
    } catch (error) {
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.');
    }
  };

  const toggleCategory = (category: string) => {
    const current = selectedCategories || [];
    if (current.includes(category)) {
      setValue('categories', current.filter(c => c !== category), { shouldValidate: true });
    } else {
      setValue('categories', [...current, category], { shouldValidate: true });
    }
  };

  const t = {
    ko: {
      title: 'AI 뉴스 데일리 구독하기',
      subtitle: '매일 아침, 놓치면 안 될 AI 소식을 이메일로 받아보세요.',
      emailPlaceholder: '이메일 주소',
      frequencyLabel: '발송 주기',
      categoriesLabel: '관심 카테고리 (선택)',
      allCategories: '전체',
      subscribeBtn: '구독하기',
      subscribing: '구독 중...',
      successTitle: '구독 완료!',
      successMessage: '확인 이메일을 발송했습니다. 받은 편지함을 확인해주세요.',
      errorTitle: '구독 실패',
      privacyNote: '스팸 없음, 언제든 한 번에 구독 취소 가능.',
    },
    en: {
      title: 'Subscribe to AI News Daily',
      subtitle: 'Get daily AI news delivered to your inbox every morning.',
      emailPlaceholder: 'Email address',
      frequencyLabel: 'Frequency',
      categoriesLabel: 'Categories (optional)',
      allCategories: 'All',
      subscribeBtn: 'Subscribe',
      subscribing: 'Subscribing...',
      successTitle: 'Subscribed!',
      successMessage: 'Confirmation email sent. Check your inbox.',
      errorTitle: 'Subscription Failed',
      privacyNote: 'No spam, unsubscribe anytime with one click.',
    },
  }[locale];

  if (status === 'success') {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-6 text-center dark:border-green-800 dark:bg-green-900/20" role="status">
        <Check className="h-12 w-12 text-green-600 mx-auto mb-3" aria-hidden="true" />
        <h3 className="text-lg font-semibold text-green-800 dark:text-green-200">{t.successTitle}</h3>
        <p className="mt-2 text-green-700 dark:text-green-300">{t.successMessage}</p>
      </div>
    );
  }

  const cardStyles = variant === 'card'
    ? 'rounded-2xl border border-border bg-card p-6 shadow-sm'
    : variant === 'inline'
    ? 'rounded-xl border border-border bg-muted/50 p-4'
    : 'rounded-xl border border-border bg-card p-6';

  return (
    <section className={cardStyles} aria-labelledby="subscribe-title">
      <header className="mb-4 text-center">
        <Mail className="h-10 w-10 text-primary mx-auto mb-2" aria-hidden="true" />
        <h2 id="subscribe-title" className="text-xl font-bold">{t.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.subtitle}</p>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {/* Email */}
        <div>
          <label htmlFor="email" className="sr-only">{t.emailPlaceholder}</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <input
              {...register('email')}
              id="email"
              type="email"
              placeholder={t.emailPlaceholder}
              className={cn(
                'w-full pl-10 pr-4 py-3 rounded-lg border bg-background',
                'focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                errors.email && 'border-red-500 focus:ring-red-500'
              )}
              disabled={status === 'submitting'}
              aria-invalid={errors.email ? 'true' : 'false'}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
            {errors.email && (
              <p id="email-error" className="mt-1 text-sm text-red-500" role="alert">
                {errors.email.message}
              </p>
            )}
          </div>
        </div>

        {/* Frequency */}
        <div>
          <label htmlFor="frequency" className="block text-sm font-medium mb-2">{t.frequencyLabel}</label>
          <select
            {...register('frequency')}
            id="frequency"
            className="w-full px-4 py-3 rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            disabled={status === 'submitting'}
          >
            {frequencyOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label[locale]}
              </option>
            ))}
          </select>
        </div>

        {/* Categories */}
        <div>
          <label className="block text-sm font-medium mb-2">{t.categoriesLabel}</label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setValue('categories', selectedCategories.length === categoryOptions.length ? [] : categoryOptions.map(c => c.value))}
              className={cn(
                'px-3 py-1.5 text-sm font-medium rounded-full transition-colors',
                selectedCategories.length === categoryOptions.length
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
              )}
            >
              {t.allCategories}
            </button>
            {categoryOptions.map(cat => (
              <button
                key={cat.value}
                type="button"
                onClick={() => toggleCategory(cat.value)}
                className={cn(
                  'px-3 py-1.5 text-sm font-medium rounded-full transition-colors',
                  selectedCategories.includes(cat.value)
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                )}
              >
                {cat.label[locale]}
              </button>
            ))}
          </div>
        </div>

        {/* Privacy Note */}
        <p className="text-xs text-muted-foreground/70 text-center">{t.privacyNote}</p>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={status === 'submitting'}
          className={cn(
            'w-full py-3 px-4 rounded-lg font-medium transition-colors',
            'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2',
            status === 'submitting'
              ? 'bg-primary/50 text-primary-foreground cursor-wait'
              : 'bg-primary text-primary-foreground hover:bg-primary/90'
          )}
        >
          {status === 'submitting' ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin mr-2" aria-hidden="true" />
              {t.subscribing}
            </>
          ) : (
            t.subscribeBtn
          )}
        </button>

        {status === 'error' && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center dark:border-red-800 dark:bg-red-900/20" role="alert">
            <AlertCircle className="h-5 w-5 text-red-600 mx-auto mb-1" aria-hidden="true" />
            <p className="text-sm text-red-700 dark:text-red-300">{t.errorTitle}</p>
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errorMessage}</p>
          </div>
        )}
      </form>
    </section>
  );
}