param(
  [string]$SourceDirectory = (Join-Path $PSScriptRoot '../anhthebongda/golden-ball-source'),
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '../public/collection-3d/assets')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# Original Common/Uncommon sheets and the revised portrait Rare/Epic/Legendary artwork.
# Rectangles are calibrated to their 1247x1261 canvas and retain the entire
# beveled border; no stretching, resampling or portrait editing is performed.
$groups = @(
  @{ Size = 3210793; Name = 'Common'; Cards = @(
    @{ File='GB-01-Stanley-Matthews-1956.png'; Rect=@(7,5,405,620) },
    @{ File='GB-02-Denis-Law-1964.png'; Rect=@(423,5,400,620) },
    @{ File='GB-03-Allan-Simonsen-1977.png'; Rect=@(835,5,406,620) },
    @{ File='GB-04-Ihor-Belanov-1986.png'; Rect=@(7,634,405,620) },
    @{ File='GB-05-Jean-Pierre-Papin-1991.png'; Rect=@(423,634,400,620) },
    @{ File='GB-06-Michael-Owen-2001.png'; Rect=@(835,634,406,620) }
  ) },
  @{ Size = 2560774; Name = 'Uncommon'; Cards = @(
    @{ File='GB-07-Paolo-Rossi-1982.png'; Rect=@(137,2,484,624) },
    @{ File='GB-08-Lothar-Matthaus-1990.png'; Rect=@(628,2,484,624) },
    @{ File='GB-09-George-Weah-1995.png'; Rect=@(137,632,484,607) },
    @{ File='GB-10-Pavel-Nedved-2003.png'; Rect=@(628,632,484,607) }
  ) },
  @{ SourceName='gb-portrait-rare-epic.png'; Width=1122; Height=1402; Name = 'Rare / Epic'; Cards = @(
    @{ File='GB-11-Rivaldo-1999.png'; Rect=@(9,4,548,690) },
    @{ File='GB-12-Kaka-2007.png'; Rect=@(565,4,548,690) },
    @{ File='GB-13-Johan-Cruyff-1971.png'; Rect=@(9,701,548,690) },
    @{ File='GB-14-Cristiano-Ronaldo-2017.png'; Rect=@(565,701,548,690) }
  ) },
  @{ SourceName='gb-portrait-legendary.png'; Width=1117; Height=1408; Name = 'Legendary'; Cards = @(
    @{ File='GB-15-Marco-van-Basten-1988.png'; Rect=@(10,6,1096,1380) }
  ) }
)
$sourceFiles = @(Get-ChildItem -LiteralPath $SourceDirectory -File -Filter '*.png')
$resolved = @()
foreach ($group in $groups) {
  $matches = if ($group.SourceName) { @($sourceFiles | Where-Object { $_.Name -eq $group.SourceName }) } else { @($sourceFiles | Where-Object { $_.Length -eq $group.Size }) }
  if ($matches.Count -ne 1) {
    throw "Expected exactly one original $($group.Name) sheet ($($group.Size) bytes), found $($matches.Count)."
  }
  $resolved += @{ Group=$group; Source=$matches[0] }
}
$dest = (Resolve-Path -LiteralPath $OutputDirectory).Path
foreach ($entry in $resolved) {
  $bitmap = [System.Drawing.Bitmap]::new($entry.Source.FullName)
  try {
    if ($bitmap.Width -ne $(if ($entry.Group.Width) { $entry.Group.Width } else { 1247 }) -or $bitmap.Height -ne $(if ($entry.Group.Height) { $entry.Group.Height } else { 1261 })) {
      throw "Unexpected source dimensions for $($entry.Group.Name): $($bitmap.Width)x$($bitmap.Height)."
    }
    foreach ($card in $entry.Group.Cards) {
      $x,$y,$w,$h = $card.Rect
      if ($x -lt 0 -or $y -lt 0 -or $x+$w -gt $bitmap.Width -or $y+$h -gt $bitmap.Height) {
        throw "Invalid crop for $($card.File)"
      }
      $crop = $bitmap.Clone([System.Drawing.Rectangle]::new($x,$y,$w,$h),[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      try {
        $target = Join-Path $dest $card.File
        $crop.Save($target,[System.Drawing.Imaging.ImageFormat]::Png)
        Write-Output "$($card.File): $($crop.Width)x$($crop.Height)"
      } finally { $crop.Dispose() }
    }
  } finally { $bitmap.Dispose() }
}
Write-Output 'Imported 15 Golden Ball cards.'
