#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bin="$PWD/.loctx/bin"
mkdir -p "$bin"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

case "$(uname -sm)" in
  'Linux x86_64') arch=amd64 ;;
  'Linux aarch64') arch=arm64 ;;
  *) echo "Use Linux amd64 or arm64 for the toolchain." >&2; exit 1 ;;
esac

install_release() {
  local repo=$1 version=$2 archive=$3 member=$4 digest=$5
  local name=${repo##*/}
  if [[ $arch == arm64 ]]; then digest=$6; fi
  local destination="$bin/$name-$version"
  if [[ ! -x $destination ]]; then
    curl -fsSL --retry 3 "https://github.com/$repo/releases/download/v$version/$archive" -o "$tmp/archive"
    echo "$digest  $tmp/archive" | sha256sum -c -
    tar -xOf "$tmp/archive" "$member" > "$tmp/$name"
    chmod 755 "$tmp/$name"
    mv "$tmp/$name" "$destination"
  fi
  ln -sfn "$name-$version" "$bin/$name"
}

lint="golangci-lint-2.16.0-linux-$arch"
install_release golangci/golangci-lint 2.16.0 "$lint.tar.gz" "$lint/golangci-lint" \
  9bb2f6f4a1d527a30f4dbf185efcb6435e86578f3bef62eb0a476467ca15e758 \
  528fd13315d32c624407cbd1f8e0193cbb469c3911ff5c998fbc5a40091e1066
install_release trufflesecurity/trufflehog 3.101.0 "trufflehog_3.101.0_linux_$arch.tar.gz" trufflehog \
  6e23e5a51c4be627243c31300c3b00f0aa8582d8de691c6be1d0a0b4e4108b67 \
  24238c8ce1fd697755db00a229378c629e1f99bef43649e26632e845c3dcf0ea
install_release rhysd/actionlint 1.7.12 "actionlint_1.7.12_linux_$arch.tar.gz" actionlint \
  8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8 \
  325e971b6ba9bfa504672e29be93c24981eeb1c07576d730e9f7c8805afff0c6

if [[ ! -x $bin/govulncheck-1.11.0 ]]; then
  GOBIN="$tmp" go install golang.org/x/vuln/cmd/govulncheck@v1.11.0
  mv "$tmp/govulncheck" "$bin/govulncheck-1.11.0"
fi
ln -sfn govulncheck-1.11.0 "$bin/govulncheck"
