#!/bin/sh
set -eu

url=${1:-http://127.0.0.1:5173/}
body=$(mktemp)
headers=$(mktemp)
expected=$(mktemp)
trap 'rm -f "$body" "$headers" "$expected"' EXIT HUP INT TERM

status=$(curl -sS -D "$headers" -o "$body" -w '%{http_code}' "$url")
if [ "$status" != 200 ]; then
  printf 'expected HTTP 200, got %s\n' "$status" >&2
  exit 1
fi
if ! grep -Eiq '^content-type: text/plain([;[:space:]]|$)' "$headers"; then
  printf 'expected a text/plain content type\n' >&2
  exit 1
fi
printf 'algernon ok' > "$expected"
if ! cmp -s "$expected" "$body"; then
  printf 'response body did not match exact expected bytes\n' >&2
  exit 1
fi
printf 'HTTP 200, text/plain, exact body verified at %s\n' "$url"
