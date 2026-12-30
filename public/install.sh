#!/bin/sh
# NURZA CLI installer for macOS and Linux.
#   curl -fsSL https://github.com/yourboomax/nurza-community/releases/latest/download/install.sh | sh
#
# NURZA_VERSION=v0.4.0          install one release instead of the latest
# NURZA_INSTALL_DIR=~/bin       change the folder (default ~/.local/bin)
# NURZA_NO_MODIFY_PATH=1        do not edit the shell profile
#
# Messages go to stdout on purpose. Some shell themes discard stderr.
set -eu

repo="https://github.com/yourboomax/nurza-community/releases"

fail() {
    echo "NURZA: $1"
    exit 1
}
has() { command -v "$1" >/dev/null 2>&1; }

fetch() {
    if has curl; then
        curl --proto '=https' --tlsv1.2 -fsSL --retry 3 -o "$2" "$1"
    elif has wget; then
        wget -q --https-only -O "$2" "$1"
    else
        fail "curl atau wget diperlukan."
    fi
}
digest() {
    if has sha256sum; then
        sha256sum "$1" | cut -d ' ' -f 1
    elif has shasum; then
        shasum -a 256 "$1" | cut -d ' ' -f 1
    else
        fail "sha256sum atau shasum diperlukan untuk memeriksa unduhan."
    fi
}

target() {
    machine=$(uname -m)
    case "$(uname -s)" in
        Darwin)
            # A terminal under Rosetta reports x86_64 on Apple Silicon.
            if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ]; then
                machine=arm64
            fi
            system=apple-darwin
            ;;
        Linux) system=unknown-linux-musl ;;
        *) fail "Sistem ini belum didukung. Di Windows, pakai PowerShell dan install.ps1." ;;
    esac
    case "$machine" in
        arm64 | aarch64) echo "aarch64-$system" ;;
        x86_64 | amd64) echo "x86_64-$system" ;;
        *) fail "Prosesor $machine belum didukung." ;;
    esac
}

add_to_path() {
    folder=$1
    case ":$PATH:" in
        *":$folder:"*) return 0 ;;
    esac
    # Keep $HOME in the profile, so it survives a renamed user folder.
    case "$folder" in
        "$HOME"/*) shown="\$HOME/${folder#"$HOME"/}" ;;
        *) shown=$folder ;;
    esac
    line="export PATH=\"$shown:\$PATH\""
    case "$(basename "${SHELL:-sh}")" in
        zsh) profile="${ZDOTDIR:-$HOME}/.zshrc" ;;
        bash)
            if [ "$(uname -s)" = Darwin ]; then
                profile="$HOME/.bash_profile"
            else
                profile="$HOME/.bashrc"
            fi
            ;;
        fish)
            profile="${XDG_CONFIG_HOME:-$HOME/.config}/fish/conf.d/nurza.fish"
            line="fish_add_path \"$shown\""
            ;;
        *) profile="$HOME/.profile" ;;
    esac
    if [ "${NURZA_NO_MODIFY_PATH:-0}" = 1 ]; then
        echo "Tambahkan ke PATH: $line"
        return 0
    fi
    if ! grep -qsF "$line" "$profile"; then
        mkdir -p "$(dirname "$profile")"
        printf '\n# NURZA CLI\n%s\n' "$line" >>"$profile" || fail "$profile tidak dapat diubah."
        echo "PATH ditambahkan di $profile"
    fi
    echo
    echo "Buka terminal baru, atau jalankan sekarang:"
    echo "  $line"
}

main() {
    [ -n "${HOME:-}" ] || fail "HOME tidak diatur."
    folder=${NURZA_INSTALL_DIR:-$HOME/.local/bin}
    case "$folder" in
        /*) ;;
        *) fail "NURZA_INSTALL_DIR harus berupa jalur lengkap." ;;
    esac
    version=${NURZA_VERSION:-latest}
    case "$version" in
        latest) source="$repo/latest/download" ;;
        v[0-9]*) source="$repo/download/$version" ;;
        *) fail "NURZA_VERSION harus seperti v0.4.0." ;;
    esac
    name="nurza-$(target).tar.gz"

    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    trap 'exit 1' HUP INT TERM
    echo "Mengunduh $name"
    fetch "$source/$name" "$work/$name" || fail "Unduhan gagal. Periksa jaringan lalu coba lagi."
    fetch "$source/SHA256SUMS" "$work/SHA256SUMS" || fail "Daftar checksum tidak dapat diunduh."
    expected=$(awk -v name="$name" '$2 == name { print $1 }' "$work/SHA256SUMS")
    [ -n "$expected" ] || fail "Checksum untuk $name tidak ditemukan."
    [ "$(digest "$work/$name")" = "$expected" ] || fail "Checksum tidak cocok. Tidak ada yang dipasang."

    tar -xzf "$work/$name" -C "$work" nurza
    chmod 755 "$work/nurza"
    installed=$("$work/nurza" --version) || fail "Program tidak dapat berjalan di sistem ini."
    mkdir -p "$folder" || fail "$folder tidak dapat dibuat."
    # Replace in one step, so a running copy keeps working until it ends.
    cp "$work/nurza" "$folder/.nurza.new.$$" || fail "$folder tidak dapat ditulis."
    mv -f "$folder/.nurza.new.$$" "$folder/nurza"
    echo "Terpasang: $installed di $folder"

    first=$(command -v nurza 2>/dev/null || true)
    if [ -n "$first" ] && [ "$first" != "$folder/nurza" ]; then
        echo
        echo "Ada NURZA lain yang dipakai lebih dulu: $first"
        case "$first" in
            */.cargo/bin/nurza) echo "Hapus dengan: cargo uninstall nurza-cli" ;;
            *) echo "Hapus berkas itu supaya versi baru yang dipakai." ;;
        esac
    fi
    add_to_path "$folder"
    echo
    echo "Mulai: buka folder proyek lalu ketik  nurza"
}
# The whole script is read before anything runs.
main "$@"
