#!/usr/bin/env bash
# Tạo source.zip (mã nguồn + script dựng lại) và dist.zip (gói đăng Netlify) trong thư mục release/
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/build.mjs
mkdir -p release
rm -f release/source.zip release/dist.zip
zip -qr release/source.zip README.md package.json netlify.toml .gitignore src games scripts tests netlify
(cd dist && zip -qr ../release/dist.zip .)
ls -la release
