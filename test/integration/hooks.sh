#!/usr/bin/env bash
# Run after bootstrap. Exercise real hooks in a disposable clone.
set -euo pipefail
cd "$(dirname "$0")/../.."
root=$PWD
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git clone -q --no-local "$root" "$tmp/repo"
cd "$tmp/repo"
git config user.name "Hook Test"
git config user.email "hooks@example.invalid"
ln -s "$root/node_modules" node_modules
mkdir -p .loctx
ln -s "$root/.loctx/bin" .loctx/bin
node_modules/.bin/lefthook install
reject() {
  if "$@" > "$tmp/log" 2>&1; then
    echo "Expected rejection from $1" >&2
    exit 1
  fi
}

echo 'export const n=1' > sample.ts
git add sample.ts
reject git commit -m "test: check formatting"
grep -q sample.ts "$tmp/log"
echo 'export const n = 1;' > sample.ts
git add sample.ts
echo 'unstaged' >> sample.ts
reject git commit -m "bad message"
grep -q 'Conventional Commits' "$tmp/log"
git commit -qm "test: preserve unstaged edits"
grep -q unstaged sample.ts
base=$(git rev-parse HEAD)
git init -q --bare "$tmp/remote"
git push -q "$tmp/remote" HEAD:refs/heads/clean

# Generate a disposable credential-shaped fixture inside the temporary clone.
python3 -c 'import secrets; print("gh" + "p_" + secrets.token_hex(18))' > fixture.txt
git add fixture.txt
git commit -qm "test: introduce synthetic fixture"
git rm -q fixture.txt
git commit -qm "test: remove synthetic fixture"
reject git push "$tmp/remote" "$base:refs/heads/another" HEAD:refs/heads/dirty
grep -q fixture.txt "$tmp/log"
if git --git-dir="$tmp/remote" show-ref --verify --quiet refs/heads/dirty; then
  echo "Unexpected push" >&2
  exit 1
fi
# A release scans the full history even when the revision is already on master.
git update-ref refs/remotes/origin/master HEAD
reject bash script/scan.sh --all HEAD
grep -q fixture.txt "$tmp/log"
echo 'Hook checks passed.'
