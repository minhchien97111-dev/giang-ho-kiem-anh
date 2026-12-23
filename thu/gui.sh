#!/bin/bash
# Đẩy kết quả (thư mục ra/) lên một nhánh riêng để máy tính ở nhà lấy về; mỗi lần thay hẳn lần trước
set -e
mkdir -p ra && cd ra && echo "$GITHUB_SHA" > ma.txt
git init -q -b kq && git add -A
git -c user.name=github-actions -c user.email=41898282+github-actions[bot]@users.noreply.github.com commit -qm "Kết quả $1"
git push -qf "https://x-access-token:$GH@github.com/$GITHUB_REPOSITORY.git" "kq:$1"
