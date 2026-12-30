# NURZA CLI installer for Windows PowerShell 5.1 and PowerShell 7.
#   irm https://github.com/yourboomax/nurza-community/releases/latest/download/install.ps1 | iex
#
# $env:NURZA_VERSION = 'v0.4.0'       install one release instead of the latest
# $env:NURZA_INSTALL_DIR = 'D:\bin'   change the folder
# $env:NURZA_NO_MODIFY_PATH = '1'     do not change the user PATH
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $repo = 'https://github.com/yourboomax/nurza-community/releases'

    # The registry value is right even when PowerShell itself is emulated.
    $machine = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment').PROCESSOR_ARCHITECTURE
    $arch = switch ($machine) {
        'AMD64' { 'x86_64' }
        'ARM64' { 'aarch64' }
        default { throw "NURZA: prosesor $machine belum didukung." }
    }
    $version = if ($env:NURZA_VERSION) { $env:NURZA_VERSION } else { 'latest' }
    $source = if ($version -eq 'latest') { "$repo/latest/download" }
        elseif ($version -match '^v[0-9][0-9A-Za-z.-]*$') { "$repo/download/$version" }
        else { throw 'NURZA: NURZA_VERSION harus seperti v0.4.0.' }
    $folder = if ($env:NURZA_INSTALL_DIR) { $env:NURZA_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA 'Programs\nurza' }
    $name = "nurza-$arch-pc-windows-msvc.zip"
    $work = Join-Path ([IO.Path]::GetTempPath()) ('nurza-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        Write-Host "Mengunduh $name"
        Invoke-WebRequest -UseBasicParsing "$source/$name" -OutFile "$work\$name"
        Invoke-WebRequest -UseBasicParsing "$source/SHA256SUMS" -OutFile "$work\SHA256SUMS"
        $expected = Get-Content "$work\SHA256SUMS" | ForEach-Object {
            $part = $_ -split '\s+'
            if ($part[1] -eq $name) { $part[0] }
        }
        if (-not $expected) { throw "NURZA: checksum untuk $name tidak ditemukan." }
        if ((Get-FileHash "$work\$name" -Algorithm SHA256).Hash -ne $expected) {
            throw 'NURZA: checksum tidak cocok. Tidak ada yang dipasang.'
        }
        Expand-Archive "$work\$name" "$work\files"
        $installed = & "$work\files\nurza.exe" --version
        if ($LASTEXITCODE -ne 0) { throw 'NURZA: program tidak dapat berjalan di sistem ini.' }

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
        Write-Host "Terpasang: $installed di $folder"
    }
    finally { Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue }

    $listed = { param($text) ($text -split ';' | ForEach-Object { $_.TrimEnd('\') }) -contains $folder.TrimEnd('\') }
    if ($env:NURZA_NO_MODIFY_PATH -eq '1') {
        Write-Host "Tambahkan ke PATH: $folder"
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
            Write-Host 'PATH pengguna diperbarui.'
        }
        $key.Close()
    }
    if (-not (& $listed $env:Path)) { $env:Path = "$folder;$env:Path" }
    $first = (Get-Command nurza -ErrorAction SilentlyContinue).Source
    if ($first -and $first -ne (Join-Path $folder 'nurza.exe')) {
        Write-Host "Ada NURZA lain yang dipakai lebih dulu: $first"
    }
    Write-Host ''
    Write-Host 'Mulai: buka folder proyek lalu ketik  nurza'
}
