// =============================================================================
// AI News Daily - Metrics Definitions (Prometheus compatible)
// =============================================================================

/**
 * 메트릭 정의 (이름, 타입, 레이블, 버킷)
 * 실제 구현에서는 prom-client 사용 권장
 */

export const METRICS = {
  // ===========================================================================
  // COLLECTOR METRICS
  // ===========================================================================
  'collector.items_found': {
    type: 'counter',
    help: 'Total items found by collector',
    labels: ['source'],
  },
  'collector.items_new': {
    type: 'counter',
    help: 'Total new items collected (after dedup)',
    labels: ['source'],
  },
  'collector.items_duplicate': {
    type: 'counter',
    help: 'Total duplicate items filtered',
    labels: ['source'],
  },
  'collector.items_error': {
    type: 'counter',
    help: 'Total items with errors',
    labels: ['source', 'error_type'],
  },
  'collector.latency_ms': {
    type: 'histogram',
    help: 'Collector execution latency in milliseconds',
    labels: ['source'],
    buckets: [100, 500, 1000, 5000, 10000, 30000, 60000],
  },
  'collector.api_calls': {
    type: 'counter',
    help: 'API calls made by collector',
    labels: ['source', 'endpoint', 'status'],
  },
  'collector.rate_limit_hits': {
    type: 'counter',
    help: 'Rate limit hits',
    labels: ['source'],
  },

  // ===========================================================================
  // PROCESSOR METRICS
  // ===========================================================================
  'processor.stage_duration_ms': {
    type: 'histogram',
    help: 'Processing stage duration in milliseconds',
    labels: ['stage'],
    buckets: [100, 500, 1000, 5000, 10000, 30000, 60000, 120000, 300000],
  },
  'processor.stage_input_count': {
    type: 'counter',
    help: 'Items input to stage',
    labels: ['stage'],
  },
  'processor.stage_output_count': {
    type: 'counter',
    help: 'Items output from stage',
    labels: ['stage'],
  },
  'processor.llm_tokens_total': {
    type: 'counter',
    help: 'Total LLM tokens used',
    labels: ['model', 'type'], // type: input, output
  },
  'processor.llm_cost_usd': {
    type: 'counter',
    help: 'LLM cost in USD',
    labels: ['model'],
  },
  'processor.llm_calls_total': {
    type: 'counter',
    help: 'Total LLM API calls',
    labels: ['model', 'status'], // status: success, error, timeout
  },
  'processor.llm_latency_ms': {
    type: 'histogram',
    help: 'LLM API latency',
    labels: ['model'],
    buckets: [500, 1000, 2000, 5000, 10000, 20000, 60000],
  },
  'processor.articles_created': {
    type: 'counter',
    help: 'Total articles created',
    labels: ['category'],
  },
  'processor.clusters_created': {
    type: 'counter',
    help: 'Total clusters created',
  },
  'processor.dedupe_ratio': {
    type: 'gauge',
    help: 'Deduplication ratio (output/input)',
  },

  // ===========================================================================
  // PUBLISHER METRICS
  // ===========================================================================
  'publisher.edition_published': {
    type: 'counter',
    help: 'Editions published',
    labels: ['edition_type', 'status'], // edition_type: daily, breaking, weekly; status: success, failed
  },
  'publisher.articles_published': {
    type: 'counter',
    help: 'Articles published in edition',
    labels: ['category'],
  },
  'publisher.cache_purge_duration_ms': {
    type: 'histogram',
    help: 'Cache purge duration',
    buckets: [100, 500, 1000, 5000, 10000],
  },
  'publisher.rss_generation_duration_ms': {
    type: 'histogram',
    help: 'RSS feed generation duration',
    labels: ['locale'],
    buckets: [50, 100, 500, 1000, 5000],
  },

  // ===========================================================================
  // DISTRIBUTOR METRICS
  // ===========================================================================
  'distributor.emails_sent': {
    type: 'counter',
    help: 'Emails sent',
    labels: ['type', 'status'], // type: daily, weekly, breaking; status: sent, delivered, opened, clicked, bounced, complained
  },
  'distributor.email_recipients': {
    type: 'gauge',
    help: 'Active email recipients',
    labels: ['frequency'],
  },
  'distributor.slack_messages': {
    type: 'counter',
    help: 'Slack messages sent',
    labels: ['channel', 'status'],
  },
  'distributor.discord_messages': {
    type: 'counter',
    help: 'Discord messages sent',
    labels: ['channel', 'status'],
  },
  'distributor.chrome_extension_updates': {
    type: 'counter',
    help: 'Chrome extension content updates',
    labels: ['status'],
  },

  // ===========================================================================
  // WEB/FRONTEND METRICS
  // ===========================================================================
  'web.page_views': {
    type: 'counter',
    help: 'Page views',
    labels: ['page', 'locale'],
  },
  'web.article_views': {
    type: 'counter',
    help: 'Article detail views',
    labels: ['article_id', 'locale', 'referrer'],
  },
  'web.subscriptions': {
    type: 'counter',
    help: 'Email subscriptions',
    labels: ['frequency', 'locale', 'source'],
  },
  'web.unsubscriptions': {
    type: 'counter',
    help: 'Email unsubscriptions',
    labels: ['locale', 'reason'],
  },
  'web.errors': {
    type: 'counter',
    help: 'Frontend errors',
    labels: ['page', 'error_type', 'locale'],
  },
  'web.core_web_vitals': {
    type: 'histogram',
    help: 'Core Web Vitals',
    labels: ['metric', 'page', 'locale'],
    buckets: [0, 50, 100, 200, 300, 500, 1000, 2000, 5000],
  },

  // ===========================================================================
  // SYSTEM METRICS
  // ===========================================================================
  'system.queue_depth': {
    type: 'gauge',
    help: 'Job queue depth',
    labels: ['queue'],
  },
  'system.job_duration_ms': {
    type: 'histogram',
    help: 'Job execution duration',
    labels: ['job_name', 'status'],
    buckets: [1000, 5000, 10000, 30000, 60000, 120000, 300000, 600000],
  },
  'system.job_retries': {
    type: 'counter',
    help: 'Job retries',
    labels: ['job_name'],
  },
  'system.db_connections_active': {
    type: 'gauge',
    help: 'Active database connections',
  },
  'system.db_query_duration_ms': {
    type: 'histogram',
    help: 'Database query duration',
    labels: ['operation'],
    buckets: [1, 5, 10, 50, 100, 500, 1000],
  },
  'system.redis_connections': {
    type: 'gauge',
    help: 'Redis connections',
  },
  'system.memory_usage_bytes': {
    type: 'gauge',
    help: 'Process memory usage',
  },
  'system.cpu_usage_percent': {
    type: 'gauge',
    help: 'Process CPU usage',
  },

  // ===========================================================================
  // BUSINESS METRICS
  // ===========================================================================
  'business.active_subscribers': {
    type: 'gauge',
    help: 'Active subscribers',
    labels: ['frequency', 'locale'],
  },
  'business.articles_per_day': {
    type: 'gauge',
    help: 'Articles published per day',
    labels: ['category'],
  },
  'business.avg_engagement_per_article': {
    type: 'gauge',
    help: 'Average engagement per article',
    labels: ['category'],
  },
  'business.breaking_news_count': {
    type: 'counter',
    help: 'Breaking news published',
  },
  'business.fact_check_pending': {
    type: 'gauge',
    help: 'Articles pending fact check',
  },
};

/**
 * 메트릭 네이밍 컨벤션 검증
 */
export function validateMetricName(name: string): boolean {
  // Prometheus naming: [a-zA-Z_:][a-zA-Z0-9_:]*
  return /^[a-zA-Z_:][a-zA-Z0-9_:]*$/.test(name);
}

/**
 * 레이블 값 검증
 */
export function validateLabelValue(value: string): boolean {
  // Prometheus label value: no newlines, reasonable length
  return !value.includes('\n') && value.length <= 256;
}

/**
 * 메트릭 헬퍼 클래스 (prom-client 래퍼)
 */
export class MetricsCollector {
  private metrics: Map<string, { type: string; help: string; labels: string[] }> = new Map();
  private counters: Map<string, number> = new Map();
  private gauges: Map<string, number> = new Map();
  private histograms: Map<string, number[]> = new Map();

  constructor() {
    // 기본 메트릭 등록
    for (const [name, def] of Object.entries(METRICS)) {
      this.metrics.set(name, {
        type: def.type,
        help: def.help,
        labels: def.labels || [],
      });
    }
  }

  incCounter(name: string, labels: Record<string, string> = {}, value = 1): void {
    const key = this.makeKey(name, labels);
    this.counters.set(key, (this.counters.get(key) || 0) + value);
  }

  setGauge(name: string, labels: Record<string, string> = {}, value: number): void {
    const key = this.makeKey(name, labels);
    this.gauges.set(key, value);
  }

  observeHistogram(name: string, labels: Record<string, string> = {}, value: number): void {
    const key = this.makeKey(name, labels);
    const arr = this.histograms.get(key) || [];
    arr.push(value);
    // 최대 1000개만 유지
    if (arr.length > 1000) arr.shift();
    this.histograms.set(key, arr);
  }

  private makeKey(name: string, labels: Record<string, string>): string {
    const labelStr = Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}="${v}"`)
      .join(',');
    return labelStr ? `${name}{${labelStr}}` : name;
  }

  // Prometheus exposition format으로 출력
  toPrometheusFormat(): string {
    const lines: string[] = [];

    for (const [name, def] of this.metrics) {
      lines.push(`# HELP ${name} ${def.help}`);
      lines.push(`# TYPE ${name} ${def.type}`);
    }

    for (const [key, value] of this.counters) {
      lines.push(`${key} ${value}`);
    }
    for (const [key, value] of this.gauges) {
      lines.push(`${key} ${value}`);
    }
    for (const [key, values] of this.histograms) {
      // 간단한 서머리 출력 (count, sum, buckets 생략)
      const count = values.length;
      const sum = values.reduce((a, b) => a + b, 0);
      lines.push(`${key}_count ${count}`);
      lines.push(`${key}_sum ${sum}`);
    }

    return lines.join('\n') + '\n';
  }

  reset(): void {
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
  }
}

// 싱글톤 인스턴스
export const metrics = new MetricsCollector();

/**
 * 편의 함수들
 */
export function incCounter(name: keyof typeof METRICS, labels?: Record<string, string>, value?: number) {
  metrics.incCounter(name, labels, value);
}

export function setGauge(name: keyof typeof METRICS, labels?: Record<string, string>, value?: number) {
  metrics.setGauge(name, labels, value);
}

export function observeHistogram(name: keyof typeof METRICS, labels?: Record<string, string>, value?: number) {
  metrics.observeHistogram(name, labels, value);
}