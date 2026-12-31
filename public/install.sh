#!/bin/sh
# NURZA CLI installer for macOS and Linux.
#   curl -fsSL https://nurza.ai.id/install.sh | sh
#
# NURZA_VERSION=v0.4.0          install one release instead of the latest
# NURZA_INSTALL_DIR=~/bin       change the folder (default ~/.local/bin)
# NURZA_NO_MODIFY_PATH=1        do not edit the shell profile
#
# Messages go to stdout on purpose. Some shell themes discard stderr.
set -eu

repo="https://github.com/yourboomax/nurza-community/releases"

# Gunakan pilihan eksplisit sebelum wilayah perangkat; jangan hubungi layanan lokasi.
lang=${NURZA_LANG:-}
if [ -z "$lang" ] && [ -f "${HOME:-}/.nurza/language" ]; then
    lang=$(head -n 1 "$HOME/.nurza/language" 2>/dev/null || true)
fi
case "$lang" in
    id|ID|indonesia|indonesian) lang=id ;;
    en|EN|english|inggris) lang=en ;;
    *)
        locale=${LC_ALL:-${LC_MESSAGES:-${LANG:-C}}}
        zone=${TZ:-$(readlink /etc/localtime 2>/dev/null || true)}
        if [ -z "$zone" ] && [ -r /etc/timezone ]; then zone=$(head -n 1 /etc/timezone); fi
        if [ "$(uname -s)" = Darwin ]; then
            apple=$(/usr/bin/defaults read -g AppleLocale 2>/dev/null || true)
            if [ -n "$apple" ]; then locale=$apple; zone=''; fi
        fi
        lang=en
        locale=${locale%%[.@]*}
        case "$locale" in id|id_ID|*[_-]ID|*[_-]id) lang=id ;; esac
        case "$zone" in *Asia/Jakarta|*Asia/Pontianak|*Asia/Makassar|*Asia/Ujung_Pandang|*Asia/Jayapura) lang=id ;; esac
        ;;
esac
msg() { if [ "$lang" = id ]; then printf '%s' "$1"; else printf '%s' "$2"; fi; }
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ] && [ "${TERM:-dumb}" != dumb ]; then
    accent=$(printf '\033[38;5;69m') good=$(printf '\033[38;5;71m') bad=$(printf '\033[38;5;167m')
    bold=$(printf '\033[1m') dim=$(printf '\033[2m') off=$(printf '\033[0m')
else
    accent='' good='' bad='' bold='' dim='' off=''
fi
fail() {
    echo "  ${bad}✗${off} $1"
    echo
    exit 1
}
step() { echo "  ${good}✓${off} $1"; }
has() { command -v "$1" >/dev/null 2>&1; }
welcome() {
    echo
    echo "  ${accent}██▄  ██${off}   ${bold}NURZA$off"
    echo "  ${accent}██▀█▄██${off}   ${dim}$(msg "Agen pemrograman di terminal" "Terminal coding agent")$off"
    echo "  ${accent}██  ▀██${off}   ${dim}UNH IT Center · Universitas Nurdin Hamzah$off"
    echo
}

fetch() {
    if has curl; then
        curl --proto '=https' --tlsv1.2 -fsSL --retry 3 -o "$2" "$1"
    elif has wget; then
        wget -q --https-only -O "$2" "$1"
    else
        fail "$(msg "curl atau wget diperlukan." "Install curl or wget first.")"
    fi
}
digest() {
    if has sha256sum; then
        sha256sum "$1" | cut -d ' ' -f 1
    elif has shasum; then
        shasum -a 256 "$1" | cut -d ' ' -f 1
    else
        fail "$(msg "sha256sum atau shasum diperlukan untuk memeriksa unduhan." "Install sha256sum or shasum to verify downloads.")"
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
            system='apple-darwin'
            ;;
        Linux) system='unknown-linux-musl' ;;
        *) fail "$(msg "Sistem ini belum didukung. Di Windows, pakai PowerShell dan install.ps1." "Unsupported platform. On Windows, use PowerShell and install.ps1.")" ;;
    esac
    case "$machine" in
        arm64 | aarch64) echo "aarch64-$system" ;;
        x86_64 | amd64) echo "x86_64-$system" ;;
        *) fail "$(msg "Prosesor $machine belum didukung." "Unsupported architecture: $machine.")" ;;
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
        echo "  $(msg "Tambahkan ke PATH: $line" "Add to PATH: $line")"
        return 0
    fi
    if ! grep -qsF "$line" "$profile"; then
        mkdir -p "$(dirname "$profile")"
        printf '\n# NURZA CLI\n%s\n' "$line" >>"$profile" || fail "$(msg "$profile tidak dapat diubah." "Cannot update $profile.")"
        step "$(msg "PATH ditambahkan di $profile" "Updated PATH in $profile")"
    fi
    echo
    echo "  $(msg "Buka terminal baru, atau jalankan sekarang:" "Open a new terminal or run this now:")"
    echo "    $line"
}

main() {
    [ -n "${HOME:-}" ] || fail "$(msg "HOME tidak diatur." "HOME is not set.")"
    folder=${NURZA_INSTALL_DIR:-$HOME/.local/bin}
    case "$folder" in
        /*) ;;
        *) fail "$(msg "NURZA_INSTALL_DIR harus berupa jalur lengkap." "NURZA_INSTALL_DIR must be an absolute path.")" ;;
    esac
    case "$folder" in *[\\\"\$\`:]*) fail "$(msg 'Jalur pemasangan tidak valid.' 'Invalid installation path.')" ;; esac
    version=${NURZA_VERSION:-latest}
    case "$version" in
        latest) source="$repo/latest/download" ;;
        v[0-9]*) source="$repo/download/$version" ;;
        *) fail "$(msg "NURZA_VERSION harus seperti v0.4.0." "NURZA_VERSION must look like v0.4.0.")" ;;
    esac
    platform=$(target) || fail "$platform"
    name="nurza-$platform.tar.gz"

    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    trap 'exit 1' HUP INT TERM
    welcome
    echo "  ${dim}$(msg "Mengunduh $name" "Downloading $name")$off"
    fetch "$source/$name" "$work/$name" || fail "$(msg "Unduhan gagal. Periksa jaringan lalu coba lagi." "Download failed. Check your connection and try again.")"
    fetch "$source/SHA256SUMS" "$work/SHA256SUMS" || fail "$(msg "Daftar checksum tidak dapat diunduh." "Cannot download the checksum list.")"
    expected=$(awk -v name="$name" '$2 == name { print $1 }' "$work/SHA256SUMS")
    [ -n "$expected" ] || fail "$(msg "Checksum untuk $name tidak ditemukan." "No checksum for $name.")"
    [ "$(digest "$work/$name")" = "$expected" ] || fail "$(msg "Checksum tidak cocok. Tidak ada yang dipasang." "Checksum mismatch. Nothing was installed.")"

    step "$(msg "Unduhan diperiksa" "Download verified")"

    tar -xzf "$work/$name" -C "$work" nurza
    chmod 755 "$work/nurza"
    installed=$("$work/nurza" --version) || fail "$(msg "Program tidak dapat berjalan di sistem ini." "Cannot run the program on this system.")"
    mkdir -p "$folder" || fail "$(msg "$folder tidak dapat dibuat." "Cannot create $folder.")"
    # Replace in one step, so a running copy keeps working until it ends.
    cp "$work/nurza" "$folder/.nurza.new.$$" || fail "$(msg "$folder tidak dapat ditulis." "Cannot write to $folder.")"
    mv -f "$folder/.nurza.new.$$" "$folder/nurza"
    step "$(msg "Terpasang: $installed di $folder" "Installed: $installed in $folder")"

    first=$(command -v nurza 2>/dev/null || true)
    if [ -n "$first" ] && [ "$first" != "$folder/nurza" ]; then
        echo
        echo "  $(msg "Ada NURZA lain yang dipakai lebih dulu: $first" "Another NURZA takes precedence: $first")"
        case "$first" in
            */.cargo/bin/nurza) echo "  $(msg "Hapus dengan: cargo uninstall nurza-cli" "Remove with: cargo uninstall nurza-cli")" ;;
            *) echo "  $(msg "Hapus berkas itu supaya versi baru yang dipakai." "Check your PATH to select the new version.")" ;;
        esac
    fi
    add_to_path "$folder"
    echo
    echo "  $(msg "Mulai" "Get started")"
    echo "    ${accent}cd$off $(msg "folder-proyek" "your-project")"
    echo "    ${accent}nurza$off"
    echo
}
# The whole script is read before anything runs.
main "$@"
