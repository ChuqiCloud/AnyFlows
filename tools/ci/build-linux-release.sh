#!/usr/bin/env bash
set -euo pipefail

target="${1:-}"
case "$target" in
  x86_64-unknown-linux-gnu) expected_arch=x86_64 ;;
  aarch64-unknown-linux-gnu) expected_arch=aarch64 ;;
  *) printf 'Unsupported native Linux release target: %s\n' "$target" >&2; exit 2 ;;
esac
[[ "$(uname -m)" == "$expected_arch" ]] || {
  printf 'The release runner must match target %s.\n' "$target" >&2
  exit 1
}

workspace="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
toolchain="$(sed -n 's/^channel = "\(.*\)"/\1/p' "$workspace/rust-toolchain.toml")"
[[ "$toolchain" == '1.97.1' ]] || {
  printf 'Unexpected Rust toolchain: %s\n' "$toolchain" >&2
  exit 1
}
command -v cargo >/dev/null || {
  printf 'The hosted runner must provide cargo from the pinned Rust toolchain.\n' >&2
  exit 1
}
for frontend in web-next; do
  [[ -s "$workspace/$frontend/dist/index.html" ]] || {
    printf 'Build %s before the native Linux release.\n' "$frontend" >&2
    exit 1
  }
done

cd "$workspace"
# Use the same cache paths even when the image sets CARGO_HOME for rustup.
export CARGO_HOME="$workspace/target/bookworm-cargo"
export CARGO_TARGET_DIR="$workspace/target/bookworm"
export RUSTUP_TOOLCHAIN="$toolchain"
export AF_BUILD_COMMIT="${AF_BUILD_COMMIT:-$(git rev-parse HEAD)}"
export AF_BUILD_TIME="${AF_BUILD_TIME:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}"
[[ "$(getconf GNU_LIBC_VERSION)" == "glibc 2.36" ]] || {
  echo "Linux releases require the Bookworm job container (glibc 2.36)." >&2
  exit 1
}
mkdir -p "$CARGO_HOME" "$CARGO_TARGET_DIR"

cleanup() {
  local status=$?
  trap - EXIT
  if [[ -n "${GITHUB_OUTPUT:-}" && "$status" != 124 && "$status" != 130 && "$status" != 137 && "$status" != 143 ]] \
    && [[ -d "$CARGO_HOME/registry" ]] \
    && [[ -n "$(find "$CARGO_TARGET_DIR" -type f -name '*.rlib' -size +0c -print -quit)" ]]; then
    printf 'cache-ready=true\n' >> "$GITHUB_OUTPUT"
  fi
  exit "$status"
}
trap cleanup EXIT

rustc --version --verbose
cargo build --release --locked --package af-server --package af-launcher --target "$target"
for executable in af-server anyflows-launcher; do
  binary="$CARGO_TARGET_DIR/$target/release/$executable"
  versions="$(readelf --version-info "$binary" | grep -oE "GLIBC_[0-9]+(\.[0-9]+)+" | sort -Vu)"
  maximum="$(printf "%s\n" "$versions" | sed "s/^GLIBC_//" | sort -V | tail -n 1)"
  [[ -n "$maximum" && "$(printf "%s\n" "$maximum" 2.36 | sort -V | tail -n 1)" == "2.36" ]] || {
    printf "%s exceeds the glibc 2.36 release baseline: %s\n" "$executable" "$maximum" >&2
    exit 1
  }
  printf "%s requires at most GLIBC_%s\n" "$executable" "$maximum"
  "$binary" --version
done
