module.exports = {
  apps: [
    {
      name: 'ai-news-workers',
      script: 'pnpm',
      args: 'workers',
      cwd: '/Users/joonhoseong/Desktop/workspace/Personal/reverse-engineering/ai-news-daily',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
      },
      env_file: '.env.local',
      watch: false,
      max_memory_restart: '1G',
      max_restarts: 10,
      min_uptime: '60s',
      restart_delay: 5000,
      merge_logs: true,
      error_file: './logs/workers-error.log',
      out_file: './logs/workers-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    },
  ],
};
