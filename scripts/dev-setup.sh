#!/usr/bin/env bash
# =============================================================================
# AI News Daily - Development Environment Setup
# =============================================================================
set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() { echo -e "${BLUE}[INFO]${NC} $*"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $*"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }

# Project root
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

log_info "Setting up AI News Daily development environment..."

# 1. Check prerequisites
check_command() {
  if ! command -v "$1" &> /dev/null; then
    log_error "$1 is not installed. Please install it first."
    exit 1
  fi
}

log_info "Checking prerequisites..."
check_command "node"
check_command "pnpm"
check_command "docker"
check_command "docker compose"

NODE_VERSION=$(node --version | sed 's/v//')
REQUIRED_NODE="20.0.0"
if [ "$(printf '%s\n' "$REQUIRED_NODE" "$NODE_VERSION" | sort -V | head -n1)" != "$REQUIRED_NODE" ]; then
  log_warn "Node.js version $NODE_VERSION detected. Recommended: >= $REQUIRED_NODE"
fi

PNPM_VERSION=$(pnpm --version)
log_info "Node.js: $NODE_VERSION, pnpm: $PNPM_VERSION"

# 2. Install dependencies
log_info "Installing dependencies..."
pnpm install --frozen-lockfile

# 3. Generate Prisma Client
log_info "Generating Prisma Client..."
pnpm db:generate

# 4. Start Docker services
log_info "Starting Docker services (PostgreSQL, Redis, Meilisearch, Mailpit)..."
docker compose up -d

# Wait for services to be healthy
log_info "Waiting for services to be ready..."
sleep 5

# Check PostgreSQL
for i in {1..30}; do
  if docker compose exec -T postgres pg_isready -U ai_news -d ai_news &> /dev/null; then
    log_success "PostgreSQL is ready"
    break
  fi
  if [ $i -eq 30 ]; then
    log_error "PostgreSQL failed to start"
    exit 1
  fi
  sleep 1
done

# Check Redis
for i in {1..10}; do
  if docker compose exec -T redis redis-cli ping &> /dev/null; then
    log_success "Redis is ready"
    break
  fi
  if [ $i -eq 10 ]; then
    log_error "Redis failed to start"
    exit 1
  fi
  sleep 1
done

# 5. Run database migrations
log_info "Running database migrations..."
pnpm db:migrate deploy

# 6. Seed development data
log_info "Seeding development data..."
pnpm db:seed

# 7. Build shared package
log_info "Building shared package..."
pnpm --filter=@ai-news/shared build

log_success "Development environment setup complete!"
echo ""
log_info "Next steps:"
echo "  1. Copy .env.example to .env.local and fill in your API keys"
echo "  2. Run 'pnpm dev' to start all services"
echo "  3. Open http://localhost:3000 (web) and http://localhost:8025 (Mailpit)"
echo ""
log_info "Useful commands:"
echo "  pnpm dev              - Start all dev servers"
echo "  pnpm test             - Run all tests"
echo "  pnpm db:studio        - Open Prisma Studio"
echo "  pnpm lint             - Run linting"
echo "  pnpm typecheck        - Run TypeScript type checking"
echo "  docker compose logs -f - Follow service logs"
echo "  docker compose down   - Stop all services"