#!/usr/bin/env bash
# Netlify chạy file này trước khi dựng. exit 0 = BỎ QUA lần dựng (không tốn credit), exit 1 = dựng.
# Chỉ dựng nhánh main (bản chính) và dev (bản xem trước). Không dựng Deploy Preview và nhánh khác.
if [ "$CONTEXT" = "deploy-preview" ]; then echo "Bỏ qua Deploy Preview"; exit 0; fi
if [ "$BRANCH" != "main" ] && [ "$BRANCH" != "dev" ]; then echo "Bỏ qua nhánh $BRANCH"; exit 0; fi
# Lần đầu hoặc không rõ commit trước: luôn dựng.
if [ -z "$CACHED_COMMIT_REF" ] || [ "$CACHED_COMMIT_REF" = "$COMMIT_REF" ]; then exit 1; fi
# Chỉ đổi README / tài liệu / kiểm thử: bỏ qua.
if git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- src games scripts netlify netlify.toml package.json 2>/dev/null; then
  echo "Chỉ thay đổi tài liệu – bỏ qua lần dựng"; exit 0
fi
exit 1
