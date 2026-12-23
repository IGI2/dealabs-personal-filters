param([string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'

# Build first, then compare every archived byte with the intended source file.
& (Join-Path $PSScriptRoot 'package-extension.ps1') -ProjectRoot $ProjectRoot | Out-Host
$version = (Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $ProjectRoot 'manifest.json') | ConvertFrom-Json).version
$common = @('filters.js', 'updates.js', 'panel.js', 'content.js', 'LICENSE',
    'icons/icon16.png', 'icons/icon32.png', 'icons/icon48.png', 'icons/icon128.png')
foreach ($target in @('chromium', 'firefox', 'safari')) {
    $suffix = if ($target -eq 'chromium') { '' } else { "-$target" }
    $manifestSource = if ($target -eq 'chromium') { 'manifest.json' } else { "manifest.$target.json" }
    $archivePath = Join-Path $ProjectRoot "dist/filtres-personnels-dealabs$suffix-v$version.zip"
    $archive = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
    try {
        $expected = @('manifest.json') + $common
        if ($archive.Entries.Count -ne $expected.Count) { throw "Unexpected entry count: $target" }
        foreach ($name in $expected) {
            $entry = $archive.GetEntry($name)
            if ($null -eq $entry) { throw "Missing file: $target/$name" }
            $source = if ($name -eq 'manifest.json') { $manifestSource } else { $name }
            $sourceHash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $ProjectRoot $source)).Hash
            $stream = $entry.Open()
            $sha = [System.Security.Cryptography.SHA256]::Create()
            try { $entryHash = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '') }
            finally { $sha.Dispose(); $stream.Dispose() }
            if ($sourceHash -ne $entryHash) { throw "Unexpected content: $target/$name" }
        }
        Write-Output "Package $target verified: $($expected.Count) files, version $version"
    }
    finally { $archive.Dispose() }
}
