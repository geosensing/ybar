#!/bin/sh
set -eu
cd "$(dirname "$0")/../ybar-web"
(cd backend && npm ci && npm audit && npm run build && npm test -- --runInBand)
cd frontend
npm ci
npm audit
npm run build
npm run typecheck:tests
npx --no-install playwright install --with-deps --only-shell chromium
CI=true npm run test:e2e
