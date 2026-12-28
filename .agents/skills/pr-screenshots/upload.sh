#!/usr/bin/env bash
# Adds screenshots to the pr-assets branch under pr-<N>/ and prints Markdown for each.
# Usage: upload.sh <pr-number> <image>...
set -euo pipefail

if [ $# -lt 2 ]; then
  echo "Usage: $0 <pr-number> <image>..." >&2
  exit 1
fi
pr=$1; shift

repo=$(gh repo view --json nameWithOwner -q .nameWithOwner)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export GIT_INDEX_FILE="$tmp/index"

# Start from the existing branch so earlier PRs' images are kept.
parent=()
if git fetch -q origin pr-assets 2>/dev/null; then
  git read-tree FETCH_HEAD
  parent=(-p FETCH_HEAD)
fi

for f in "$@"; do
  name=$(basename "$f")
  sips -Z 1600 "$f" --out "$tmp/$name" >/dev/null
  git update-index --add --cacheinfo "100644,$(git hash-object -w "$tmp/$name"),pr-$pr/$name"
done

commit=$(git commit-tree "$(git write-tree)" ${parent[@]+"${parent[@]}"} -m "PR #$pr screenshots")
git push -q origin "$commit:refs/heads/pr-assets"

for f in "$@"; do
  name=$(basename "$f")
  echo "![${name%.*}](https://github.com/$repo/blob/pr-assets/pr-$pr/$name?raw=true)"
done
