#!/usr/bin/env bash
# Project-specific deploy configuration.
# Sourced by scripts/deploy.sh before calling deploy-lib/deploy.sh.

export PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# ── Required ───────────────────────────────────────────────────────────────────
export VPS_HOST="root@45.76.126.189"
export VPS_APP="/opt/notes"
export SSH_KEY="$HOME/.ssh/id_ed25519"

export COMPOSE_PROJECT="notes"
export DOCKER_SERVICE="app"
export DOCKER_VOLUME="app-data"
export DB_FILE="app.db"

export REQUIREMENTS_DOC="RequirementSet.md"
export TEST_CMD="npm test"

# ── Optional ───────────────────────────────────────────────────────────────────
export NGINX_CONF="deploy/nginx.conf"
export NGINX_SITE="notes.onemorepeppy.com"
export GITHUB_REPO="miiiikeb/claude-notes"
# The platform assets are here too. They are the ones a project forgets, because
# they are not in its own tree — and an unversioned asset is served stale for four
# hours by Cloudflare, whose browser TTL overrides the origin's no-cache.
export CACHE_BUST_FILES="home.js noteEditor.js noteDetail.js tasks.js marked.min.js dompurify.min.js quill.min.js quill.snow.css turndown.min.js notes.css style.css:std-platform/public/style.css app.js:std-platform/public/app.js admin.js:std-platform/public/admin.js"
# export SMOKE_TEST_CMD="node -e \"require('http').get('http://localhost:3000/api/auth/me', r => process.exit(r.statusCode === 401 ? 0 : 1))\""
