// =============================================================================
// AI News Daily - Email Subscription API
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getEnv } from '@ai-news/shared/config';
import { validateOrThrow, isValidationError } from '@ai-news/shared/utils/validation';
import { SubscriptionFrequency, Category, SubscriptionStatus } from '@ai-news/shared/types';

const subscribeSchema = z.object({
  email: z.string().email().max(254).toLowerCase(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'BREAKING', 'MONTHLY']).default('DAILY'),
  categories: z.array(z.enum(['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER', 'BREAKING', 'INSIGHTS'])).default([]),
  locale: z.enum(['ko', 'en']).default('ko'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = validateOrThrow(subscribeSchema, body);

    const env = getEnv();

    // In production, this would:
    // 1. Check if email already exists
    // 2. Create subscriber record with PENDING status
    // 3. Send confirmation email with token
    // 4. On confirmation, update to CONFIRMED

    // For now, return success
    console.log('[Subscribe] New subscription:', data);

    // Simulate email sending (in production, use Resend)
    if (env.RESEND_API_KEY) {
      // await sendConfirmationEmail(data);
    }

    return NextResponse.json({
      success: true,
      message: data.locale === 'ko'
        ? '구독 신청이 완료되었습니다. 확인 이메일을 발송했습니다.'
        : 'Subscription successful. Confirmation email sent.',
    });
  } catch (error) {
    if (isValidationError(error)) {
      return NextResponse.json(
        { success: false, errors: error.fieldErrors },
        { status: 400 }
      );
    }

    console.error('[Subscribe] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}

// GET for confirmation link (token-based)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');
  const email = searchParams.get('email');

  if (!token || !email) {
    return NextResponse.redirect(new URL('/ko/subscribe?error=invalid_link', request.url));
  }

  // In production:
  // 1. Verify token
  // 2. Update subscriber status to CONFIRMED
  // 3. Redirect to success page

  return NextResponse.redirect(new URL('/ko/subscribe?confirmed=true', request.url));
}