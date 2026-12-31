# NURZA CLI installer for Windows PowerShell 5.1 and PowerShell 7.
#   irm https://nurza.ai.id/install.ps1 | iex
#
# $env:NURZA_VERSION = 'v0.4.0'       install one release instead of the latest
# $env:NURZA_INSTALL_DIR = 'D:\bin'   change the folder
# $env:NURZA_NO_MODIFY_PATH = '1'     do not change the user PATH
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $repo = 'https://github.com/yourboomax/nurza-community/releases'
    $lang = $env:NURZA_LANG
    $preference = Join-Path $HOME '.nurza\language'
    if (!$lang -and (Test-Path -LiteralPath $preference -PathType Leaf)) {
        $lang = Get-Content -LiteralPath $preference -TotalCount 1 -ErrorAction SilentlyContinue
    }
    $indonesian = switch -Regex ([string]$lang) {
        '^(id|indonesian|indonesia)$' { $true; break }
        '^(en|english|inggris)$' { $false; break }
        default {
            $region = (Get-ItemProperty -LiteralPath 'HKCU:\Control Panel\International\Geo' -Name Name -ErrorAction SilentlyContinue).Name
            if ($region) { $region -eq 'ID' } else { (Get-Culture).Name -match '-ID$' }
        }
    }
    $msg = { param($id, $en) if ($indonesian) { $id } else { $en } }
    # Built from code points, because this file must stay ASCII.
    $f = [string][char]0x2588; $l = [string][char]0x2584; $u = [string][char]0x2580
    $about = @('NURZA', (& $msg 'Agen pemrograman di terminal' 'Terminal coding agent'), 'UNH IT Center, Universitas Nurdin Hamzah')
    $logo = @("$f$f$l  $f$f", "$f$f$u$f$l$f$f", "$f$f  $u$f$f")
    Write-Host ''
    0..2 | ForEach-Object {
        Write-Host "  $($logo[$_])" -ForegroundColor Blue -NoNewline
        Write-Host "   $($about[$_])" -ForegroundColor $(if ($_ -eq 0) { 'White' } else { 'Gray' })
    }
    Write-Host ''
    $step = { param($text) Write-Host '  OK ' -ForegroundColor Green -NoNewline; Write-Host $text }

    # The registry value is right even when PowerShell itself is emulated.
    $machine = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment').PROCESSOR_ARCHITECTURE
    $arch = switch ($machine) {
        'AMD64' { 'x86_64' }
        'ARM64' { 'aarch64' }
        default { throw (& $msg "NURZA: prosesor $machine belum didukung." "NURZA: unsupported architecture $machine.") }
    }
    $version = if ($env:NURZA_VERSION) { $env:NURZA_VERSION } else { 'latest' }
    $source = if ($version -eq 'latest') { "$repo/latest/download" }
        elseif ($version -match '^v[0-9][0-9A-Za-z.-]*$') { "$repo/download/$version" }
        else { throw (& $msg 'NURZA: NURZA_VERSION harus seperti v0.4.0.' 'NURZA: use a version like v0.4.0.') }
    $folder = if ($env:NURZA_INSTALL_DIR) { $env:NURZA_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA 'Programs\nurza' }
    $name = "nurza-$arch-pc-windows-msvc.zip"
    $work = Join-Path ([IO.Path]::GetTempPath()) ('nurza-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        Write-Host (& $msg "  Mengunduh $name" "  Downloading $name") -ForegroundColor Gray
        Invoke-WebRequest -UseBasicParsing "$source/$name" -OutFile "$work\$name"
        Invoke-WebRequest -UseBasicParsing "$source/SHA256SUMS" -OutFile "$work\SHA256SUMS"
        $expected = Get-Content "$work\SHA256SUMS" | ForEach-Object {
            $part = $_ -split '\s+'
            if ($part[1] -eq $name) { $part[0] }
        }
        if (-not $expected) { throw (& $msg "NURZA: checksum untuk $name tidak ditemukan." "NURZA: no checksum for $name.") }
        if ((Get-FileHash "$work\$name" -Algorithm SHA256).Hash -ne $expected) {
            throw (& $msg 'NURZA: checksum tidak cocok. Tidak ada yang dipasang.' 'NURZA: checksum mismatch. Nothing was installed.')
        }
        & $step (& $msg 'Unduhan diperiksa' 'Download verified')
        Expand-Archive "$work\$name" "$work\files"
        $installed = & "$work\files\nurza.exe" --version
        if ($LASTEXITCODE -ne 0) { throw (& $msg 'NURZA: program tidak dapat berjalan di sistem ini.' 'NURZA: cannot run the program on this system.') }

        New-Item -ItemType Directory -Force -Path $folder | Out-Null
        $program = Join-Path $folder 'nurza.exe'
        # Windows can rename a running program, but not overwrite it.
        Get-ChildItem $folder -Filter 'nurza.exe.old-*' | Remove-Item -Force -ErrorAction SilentlyContinue
        $old = $null
        if (Test-Path $program) {
            $old = "$program.old-" + [guid]::NewGuid().ToString('N')
            Move-Item $program $old
        }
        try { Copy-Item "$work\files\nurza.exe" $program }
        catch {
            if ($old) { Move-Item $old $program -Force }
            throw
        }
        if ($old) { Remove-Item $old -Force -ErrorAction SilentlyContinue }
        & $step (& $msg "Terpasang: $installed di $folder" "Installed: $installed in $folder")
    }
    finally { Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue }

    $listed = { param($text) ($text -split ';' | ForEach-Object { $_.TrimEnd('\') }) -contains $folder.TrimEnd('\') }
    if ($env:NURZA_NO_MODIFY_PATH -eq '1') {
        Write-Host (& $msg "  Tambahkan ke PATH: $folder" "  Add to PATH: $folder")
    }
    else {
        # Read without expanding, so entries such as %USERPROFILE% stay intact.
        $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
        $path = [string]$key.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
        if (-not (& $listed $path)) {
            $next = if ($path) { "$folder;$path" } else { $folder }
            $key.SetValue('Path', $next, 'ExpandString')
            # Tell Explorer, so new terminals see the change.
            [Environment]::SetEnvironmentVariable('NURZA_PATH_REFRESH', $null, 'User')
            & $step (& $msg 'PATH pengguna diperbarui' 'User PATH updated')
        }
        $key.Close()
    }
    if (-not (& $listed $env:Path)) { $env:Path = "$folder;$env:Path" }
    $first = (Get-Command nurza -ErrorAction SilentlyContinue).Source
    if ($first -and $first -ne (Join-Path $folder 'nurza.exe')) {
        Write-Host (& $msg "  Ada NURZA lain yang dipakai lebih dulu: $first" "  Another NURZA takes precedence: $first")
    }
    Write-Host ''
    Write-Host (& $msg '  Mulai' '  Get started')
    Write-Host (& $msg '    cd folder-proyek' '    cd your-project')
    Write-Host '    nurza'
    Write-Host ''
}
