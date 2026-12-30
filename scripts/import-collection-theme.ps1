param(
  [Parameter(Mandatory=$true)][string]$Code,
  [Parameter(Mandatory=$true)][string]$SourceDirectory,
  [string]$OutputDirectory
)
$ErrorActionPreference='Stop'
if(!$OutputDirectory){$OutputDirectory=Join-Path $PSScriptRoot '../public/collection-3d/assets'}
Add-Type -AssemblyName System.Drawing
$catalog=Get-Content -Encoding UTF8 -Raw -LiteralPath (Join-Path $PSScriptRoot '../tools/collection-3d/collection-catalog.json') | ConvertFrom-Json
$theme=$catalog.themes | Where-Object {$_.code -eq $Code}
if(!$theme -or $theme.cards.Count -ne 15){throw 'Expected a standard 15-card theme'}
$prefix=$Code.ToLowerInvariant()
$layoutFile=Join-Path $SourceDirectory 'sheet-layout.json'
$layouts=if(Test-Path -LiteralPath $layoutFile){Get-Content -Encoding UTF8 -Raw -LiteralPath $layoutFile | ConvertFrom-Json}else{$null}
$groups=@(
  @{Suffix='common';Cols=3;Rows=2;Start=0},
  @{Suffix='uncommon';Cols=2;Rows=2;Start=6},
  @{Suffix='rare-epic';Cols=2;Rows=2;Start=10},
  @{Suffix='legendary';Cols=1;Rows=1;Start=14}
)
foreach($group in $groups){
  $sheet="$prefix-$($group.Suffix)"
  $layout=if($layouts){$layouts.PSObject.Properties[$sheet].Value}else{$null}
  $filename=if($layout.source){$layout.source}else{$sheet+'.png'}
  $source=Join-Path $SourceDirectory $filename
  if(!(Test-Path -LiteralPath $source)){Write-Warning "Pending source: $sheet";continue}
  $bitmap=[Drawing.Bitmap]::new((Resolve-Path -LiteralPath $source).Path)
  try{
    $cols=$group.Cols;$rows=$group.Rows;$factor=if($cols -eq 1){2}else{1}
    $tw=548*$factor;$th=690*$factor
    $ratio=($bitmap.Width/$cols)/($bitmap.Height/$rows)
    if(!$layout.yBoundaries -and [Math]::Abs($ratio-$tw/$th) -gt .045){throw "Invalid sheet geometry $sheet : $ratio"}
    for($i=0;$i -lt $cols*$rows;$i++){
      $col=$i%$cols;$row=[Math]::Floor($i/$cols)
      $x=[int][Math]::Floor($col*$bitmap.Width/$cols);$y=[int][Math]::Floor($row*$bitmap.Height/$rows)
      $w=[int][Math]::Floor(($col+1)*$bitmap.Width/$cols)-$x;$h=[int][Math]::Floor(($row+1)*$bitmap.Height/$rows)-$y
      if($layout.yBoundaries){$y=[int]$layout.yBoundaries[$row];$h=[int]$layout.yBoundaries[$row+1]-$y}
      if($h -le 0 -or $y+$h -gt $bitmap.Height){throw "Invalid crop $sheet"}
      $card=$theme.cards[$group.Start+$i]
      if($card.artworkOverride){
        $overrideName=[string]$card.artworkOverride
        if([IO.Path]::GetFileName($overrideName) -ne $overrideName){throw "Invalid per-card artwork override $($card.id)"}
        $overridePath=Join-Path $SourceDirectory $overrideName
        $replacement=[Drawing.Bitmap]::new((Resolve-Path -LiteralPath $overridePath).Path)
        try{
          $x=0;$y=0;$w=$replacement.Width;$h=$replacement.Height
          if([Math]::Abs(($w/$h)/($tw/$th)-1) -gt .09){throw "Invalid per-card artwork geometry $($card.id)"}
          $crop=$replacement.Clone([Drawing.Rectangle]::new(0,0,$w,$h),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
        }finally{$replacement.Dispose()}
      }else{
        $crop=$bitmap.Clone([Drawing.Rectangle]::new($x,$y,$w,$h),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
      }
      $dest=[Drawing.Bitmap]::new($tw,$th,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $g=[Drawing.Graphics]::FromImage($dest)
      try{
        $scale=[Math]::Min($tw/$w,$th/$h);$dw=$w*$scale;$dh=$h*$scale
        if($layout.fit -eq 'fill'){
          if([Math]::Abs(($w/$h)/($tw/$th)-1) -gt .09){throw "Excessive normalization $sheet"}
          $dw=$tw;$dh=$th
        }
        $g.Clear([Drawing.Color]::Black);$g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::HighQuality;$g.CompositingQuality=[Drawing.Drawing2D.CompositingQuality]::HighQuality
        $g.DrawImage($crop,[Drawing.RectangleF]::new(($tw-$dw)/2,($th-$dh)/2,$dw,$dh),[Drawing.RectangleF]::new(0,0,$w,$h),[Drawing.GraphicsUnit]::Pixel)
        $dest.Save((Join-Path $OutputDirectory ($card.id+'-Front.png')),[Drawing.Imaging.ImageFormat]::Png)
        Write-Output "$($card.id) ${tw}x${th} source ($x,$y,$w,$h)"
      }finally{$g.Dispose();$crop.Dispose();$dest.Dispose()}
    }
  }finally{$bitmap.Dispose()}
}
