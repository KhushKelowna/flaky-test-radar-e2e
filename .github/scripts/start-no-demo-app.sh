#!/usr/bin/env bash
# Starts a second copy of the built app in .app on port 3001, on its own empty database with no demo
# project and the plain "C" collation (REQ-SEED-007). Needs DATABASE_URL. Safe to run again.
set -euo pipefail

no_demo_url="$(node -e 'const u = new URL(process.env.DATABASE_URL); u.pathname += "_no_demo"; console.log(u.href)')"
cd "$(dirname "$0")/../../.app"

node -e '
  const { Client } = require("pg");
  const name = new URL(process.argv[1]).pathname.slice(1);
  if (!/^\w+$/.test(name)) throw new Error(`Unexpected database name: ${name}`);
  (async () => {
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    const found = await db.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (found.rowCount === 0) await db.query(`CREATE DATABASE "${name}" TEMPLATE template0 LOCALE_PROVIDER libc LOCALE "C"`);
    await db.end();
  })().catch((error) => { console.error(error); process.exit(1); });
' "$no_demo_url"

DATABASE_URL="$no_demo_url" npm run -s db:deploy
DATABASE_URL="$no_demo_url" nohup npm start -- -p 3001 > ../app-no-demo.log 2>&1 &

for _ in $(seq 60); do
  if node -e "fetch('http://localhost:3001/api/projects').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; then
    echo "NO_DEMO_BASE_URL=http://localhost:3001"
    echo "NO_DEMO_DATABASE_URL=$no_demo_url"
    if [ -n "${GITHUB_ENV:-}" ]; then
      echo "NO_DEMO_BASE_URL=http://localhost:3001" >> "$GITHUB_ENV"
      echo "NO_DEMO_DATABASE_URL=$no_demo_url" >> "$GITHUB_ENV"
    fi
    exit 0
  fi
  sleep 1
done
cat ../app-no-demo.log
exit 1
