param(
  [string]$MinecraftDir = "C:\Users\user\AppData\Roaming\.minecraft",
  [string]$VersionName = ""
)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.IO.Compression.FileSystem

$ProjectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$OutputRoot = Join-Path $ProjectRoot "assets\minecraft"
$VersionsDir = Join-Path $MinecraftDir "versions"
$IndexesDir = Join-Path $MinecraftDir "assets\indexes"
$ObjectsDir = Join-Path $MinecraftDir "assets\objects"

function New-Directory([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) {
    New-Item -ItemType Directory -Path $Path -Force | Out-Null
  }
}

function Convert-ZipPathToOutput([string]$ZipPath) {
  $relative = $ZipPath.Substring("assets/minecraft/".Length).Replace("/", "\")
  return Join-Path $OutputRoot $relative
}

function Get-SafeAssetIndexId($VersionJsonPath) {
  if (-not (Test-Path -LiteralPath $VersionJsonPath)) {
    return $null
  }

  $metadata = Get-Content -LiteralPath $VersionJsonPath -Raw | ConvertFrom-Json
  if ($metadata.assetIndex -and $metadata.assetIndex.id) {
    return [string]$metadata.assetIndex.id
  }
  if ($metadata.assets) {
    return [string]$metadata.assets
  }
  return $null
}

New-Directory $OutputRoot

$jarCandidates = Get-ChildItem -LiteralPath $VersionsDir -Recurse -Filter "*.jar" |
  Sort-Object LastWriteTime -Descending

if ($VersionName) {
  $jarCandidates = $jarCandidates | Where-Object {
    $_.Directory.Name -eq $VersionName -or $_.BaseName -eq $VersionName
  }
}

$selectedJar = $null
$selectedZip = $null

foreach ($jar in $jarCandidates) {
  $zip = [System.IO.Compression.ZipFile]::OpenRead($jar.FullName)
  $hasTextures = $false
  foreach ($entry in $zip.Entries) {
    if ($entry.FullName.StartsWith("assets/minecraft/textures/block/")) {
      $hasTextures = $true
      break
    }
  }

  if ($hasTextures) {
    $selectedJar = $jar
    $selectedZip = $zip
    break
  }

  $zip.Dispose()
}

if (-not $selectedJar) {
  throw "No Minecraft JAR with assets/minecraft/textures/block was found under $VersionsDir"
}

$versionJsonPath = Join-Path $selectedJar.DirectoryName ($selectedJar.BaseName + ".json")
$assetIndexId = Get-SafeAssetIndexId $versionJsonPath

if (-not $assetIndexId) {
  $latestIndex = Get-ChildItem -LiteralPath $IndexesDir -Filter "*.json" |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
  if (-not $latestIndex) {
    throw "No Minecraft asset index JSON files were found under $IndexesDir"
  }
  $assetIndexId = [System.IO.Path]::GetFileNameWithoutExtension($latestIndex.Name)
}

$assetIndexPath = Join-Path $IndexesDir ($assetIndexId + ".json")
if (-not (Test-Path -LiteralPath $assetIndexPath)) {
  throw "Expected asset index not found: $assetIndexPath"
}

$texturePrefixes = @(
  "assets/minecraft/textures/block/",
  "assets/minecraft/textures/item/",
  "assets/minecraft/textures/gui/",
  "assets/minecraft/textures/font/"
)

# Font definition JSON (providers, glyph layouts) lives outside textures/.
$fontJsonPrefix = "assets/minecraft/font/"

$textureCounts = @{
  block = 0
  item = 0
  gui = 0
  font = 0
}

$fontJsonCount = 0

try {
  foreach ($entry in $selectedZip.Entries) {
    if ([string]::IsNullOrWhiteSpace($entry.Name)) {
      continue
    }

    $isFontJson = $entry.FullName.StartsWith($fontJsonPrefix)
    $matchedPrefix = $texturePrefixes | Where-Object { $entry.FullName.StartsWith($_) } | Select-Object -First 1
    if (-not $matchedPrefix -and -not $isFontJson) {
      continue
    }

    $destination = Convert-ZipPathToOutput $entry.FullName
    New-Directory ([System.IO.Path]::GetDirectoryName($destination))
    [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $destination, $true)

    if ($entry.FullName.StartsWith("assets/minecraft/textures/block/")) {
      $textureCounts.block += 1
    } elseif ($entry.FullName.StartsWith("assets/minecraft/textures/item/")) {
      $textureCounts.item += 1
    } elseif ($entry.FullName.StartsWith("assets/minecraft/textures/gui/")) {
      $textureCounts.gui += 1
    } elseif ($entry.FullName.StartsWith("assets/minecraft/textures/font/")) {
      $textureCounts.font += 1
    } elseif ($isFontJson) {
      $fontJsonCount += 1
    }
  }
}
finally {
  $selectedZip.Dispose()
}

$indexData = Get-Content -LiteralPath $assetIndexPath -Raw | ConvertFrom-Json
$soundCount = 0
$soundBytes = 0

foreach ($property in $indexData.objects.PSObject.Properties) {
  $assetPath = [string]$property.Name
  if (-not $assetPath.StartsWith("minecraft/sounds/")) {
    continue
  }

  $hash = [string]$property.Value.hash
  if (-not $hash) {
    continue
  }

  $source = Join-Path (Join-Path $ObjectsDir $hash.Substring(0, 2)) $hash
  if (-not (Test-Path -LiteralPath $source)) {
    continue
  }

  $relative = $assetPath.Substring("minecraft/".Length).Replace("/", "\")
  $destination = Join-Path $OutputRoot $relative
  New-Directory ([System.IO.Path]::GetDirectoryName($destination))
  Copy-Item -LiteralPath $source -Destination $destination -Force

  $soundCount += 1
  $soundBytes += [int64]$property.Value.size
}

$blockTextureDir = Join-Path $OutputRoot "textures\block"
$itemTextureDir = Join-Path $OutputRoot "textures\item"
$guiTextureDir = Join-Path $OutputRoot "textures\gui"

$blockManifest = @{
  source = $selectedJar.FullName
  files = @(
    Get-ChildItem -LiteralPath $blockTextureDir -File -Filter "*.png" |
      Sort-Object Name |
      ForEach-Object { $_.Name }
  )
}

$itemManifest = @{
  source = $selectedJar.FullName
  files = @(
    Get-ChildItem -LiteralPath $itemTextureDir -File -Filter "*.png" |
      Sort-Object Name |
      ForEach-Object { $_.Name }
  )
}

$guiManifest = @{
  source = $selectedJar.FullName
  files = @(
    Get-ChildItem -LiteralPath $guiTextureDir -Recurse -File |
      Sort-Object FullName |
      ForEach-Object { $_.FullName.Substring($guiTextureDir.Length + 1).Replace("\", "/") }
  )
}

$summary = @{
  importedAt = (Get-Date).ToString("s")
  minecraftDir = $MinecraftDir
  jar = $selectedJar.FullName
  assetIndex = $assetIndexPath
  textures = $textureCounts
  fonts = @{
    json = $fontJsonCount
  }
  sounds = @{
    count = $soundCount
    bytes = $soundBytes
  }
}

($blockManifest | ConvertTo-Json -Depth 5) | Set-Content -LiteralPath (Join-Path $blockTextureDir "manifest.json") -Encoding UTF8
($itemManifest | ConvertTo-Json -Depth 5) | Set-Content -LiteralPath (Join-Path $itemTextureDir "manifest.json") -Encoding UTF8
($guiManifest | ConvertTo-Json -Depth 5) | Set-Content -LiteralPath (Join-Path $guiTextureDir "manifest.json") -Encoding UTF8
($summary | ConvertTo-Json -Depth 6) | Set-Content -LiteralPath (Join-Path $OutputRoot "import-summary.json") -Encoding UTF8

$summary | ConvertTo-Json -Depth 6
