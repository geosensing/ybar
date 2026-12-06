#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
# The archival schema is frozen. Catch any restored rows or private dump metadata.
printf '%s  %s\n' 45b867ade0b9fd942e58f0d832e7e521db5f248012d9daf5008202e5257dfa82 ybar.sql | sha256sum --check
cd ybar-web
(cd backend && npm ci && npm audit && npm run build && npm test -- --runInBand)
cd frontend
npm ci
npm audit
npm run build
npm run typecheck:tests
npx --no-install playwright install --with-deps --only-shell chromium
CI=true npm run test:e2e
