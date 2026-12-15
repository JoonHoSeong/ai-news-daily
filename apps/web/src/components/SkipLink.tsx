// =============================================================================
// AI News Daily - Skip Link (Accessibility)
// =============================================================================

export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 bg-primary text-primary-foreground px-4 py-2 rounded-md shadow-lg transition-all"
    >
      본문으로 건너뛰기
    </a>
  );
}