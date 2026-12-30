param(
  [string]$SourceDirectory = (Join-Path $PSScriptRoot '../anhthebongda/collection-themes-04-05-source'),
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '../public/collection-3d/assets')
)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$groups=@(
  @{ Sheet='er-real-common'; Cols=3; Rows=2; Start=1 },
  @{ Sheet='er-real-uncommon'; Cols=2; Rows=2; Start=7 },
  @{ Sheet='er-real-rare-epic'; Cols=2; Rows=2; Start=11 },
  @{ Sheet='er-real-legendary'; Cols=1; Rows=1; Start=15 }
)
$catalog=Get-Content -Encoding UTF8 -Raw -LiteralPath (Join-Path $PSScriptRoot '../tools/collection-3d/collection-catalog.json') | ConvertFrom-Json
$rivals=$catalog.themes | Where-Object {$_.code -eq 'ER'}
if($rivals.cards.Count -ne 15){throw 'Expected all fifteen ER cards'}
foreach($group in $groups){
  if(!(Test-Path -LiteralPath (Join-Path $SourceDirectory ($group.Sheet+'.png')))){
    Write-Warning "Pending source: $($group.Sheet)"
    continue
  }
  $file=(Resolve-Path -LiteralPath (Join-Path $SourceDirectory ($group.Sheet+'.png'))).Path
  $bitmap=[Drawing.Bitmap]::new($file)
  try{
    $cols=$group.Cols;$rows=$group.Rows;$factor=if($cols -eq 1){2}else{1}
    $tw=548*$factor;$th=690*$factor
    $cellRatio=($bitmap.Width/$cols)/($bitmap.Height/$rows)
    if([Math]::Abs($cellRatio-$tw/$th) -gt 0.045){throw "Unexpected card-sheet proportions for $($group.Sheet): $cellRatio"}
    for($i=0;$i -lt $cols*$rows;$i++){
      $col=$i%$cols;$row=[Math]::Floor($i/$cols)
      $x=[int][Math]::Floor($col*$bitmap.Width/$cols);$y=[int][Math]::Floor($row*$bitmap.Height/$rows)
      $w=[int][Math]::Floor(($col+1)*$bitmap.Width/$cols)-$x
      $h=[int][Math]::Floor(($row+1)*$bitmap.Height/$rows)-$y
      $card=$rivals.cards[$group.Start+$i-1]
      $original=if($card.previousSelection.frontAsset){$card.previousSelection.frontAsset}else{$card.frontAsset}
      $name=[IO.Path]::GetFileNameWithoutExtension($original) -replace '-Players-2026$',''
      $target=Join-Path $OutputDirectory ($name+'-Players-2026.png')
      $crop=$bitmap.Clone([Drawing.Rectangle]::new($x,$y,$w,$h),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $dest=[Drawing.Bitmap]::new($tw,$th,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $g=[Drawing.Graphics]::FromImage($dest)
      try{
        $scale=[Math]::Min($tw/$w,$th/$h);$dw=$w*$scale;$dh=$h*$scale
        $g.Clear([Drawing.Color]::Black)
        $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.CompositingQuality=[Drawing.Drawing2D.CompositingQuality]::HighQuality
        $g.DrawImage($crop,[Drawing.RectangleF]::new(($tw-$dw)/2,($th-$dh)/2,$dw,$dh),[Drawing.RectangleF]::new(0,0,$w,$h),[Drawing.GraphicsUnit]::Pixel)
        $dest.Save($target,[Drawing.Imaging.ImageFormat]::Png)
        Write-Output "$($card.id) ${tw}x${th} ($x,$y,$w,$h)"
      }finally{$g.Dispose();$crop.Dispose();$dest.Dispose()}
    }
  }finally{$bitmap.Dispose()}
}
