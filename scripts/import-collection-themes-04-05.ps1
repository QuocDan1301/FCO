param(
  [string]$SourceDirectory = (Join-Path $PSScriptRoot '../anhthebongda/collection-themes-04-05-source'),
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '../public/collection-3d/assets')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# Each sheet is an evenly spaced grid. Keep the whole card within its own
# cell, including ornamental edges; fit rather than stretch into 548:690.
$groups = @(
  @{ Sheet='er-common'; Cols=3; Rows=2; Files=@('ER-01-Ajax-Feyenoord','ER-02-Benfica-Porto','ER-03-Olympiacos-Panathinaikos','ER-04-Galatasaray-Fenerbahce','ER-05-Flamengo-Fluminense','ER-06-Celtic-Rangers') },
  @{ Sheet='er-uncommon'; Cols=2; Rows=2; Files=@('ER-07-Arsenal-Tottenham','ER-08-Bayern-Munich-Borussia-Dortmund','ER-09-Manchester-City-Manchester-United','ER-10-Juventus-Inter-Milan') },
  @{ Sheet='er-rare-epic'; Cols=2; Rows=2; Files=@('ER-11-AC-Milan-Inter-Milan','ER-12-Liverpool-Manchester-United','ER-13-Boca-Juniors-River-Plate','ER-14-Real-Madrid-Atletico-Madrid') },
  @{ Sheet='er-legendary'; Cols=1; Rows=1; Files=@('ER-15-Barcelona-Real-Madrid') },
  @{ Sheet='ft-common'; Cols=3; Rows=2; Files=@('FT-01-Celtic-Park','FT-02-Stade-Velodrome','FT-03-Parc-des-Princes','FT-04-Johan-Cruijff-ArenA','FT-05-Allianz-Arena','FT-06-Estadio-Monumental') },
  @{ Sheet='ft-uncommon'; Cols=2; Rows=2; Files=@('FT-07-La-Bombonera','FT-08-Signal-Iduna-Park','FT-09-San-Siro','FT-10-Old-Trafford') },
  @{ Sheet='ft-rare-epic'; Cols=2; Rows=2; Files=@('FT-11-Wembley','FT-12-Anfield','FT-13-Maracana','FT-14-Spotify-Camp-Nou') },
  @{ Sheet='ft-legendary'; Cols=1; Rows=1; Files=@('FT-15-Santiago-Bernabeu') }
)
foreach($group in $groups){
  $source=(Resolve-Path -LiteralPath (Join-Path $SourceDirectory ($group.Sheet+'.png'))).Path
  $bitmap=[Drawing.Bitmap]::new($source)
  try{
    $cols=$group.Cols; $rows=$group.Rows
    $factor=if($cols -eq 1){2}else{1}
    $tw=548*$factor; $th=690*$factor
    for($i=0;$i -lt $group.Files.Count;$i++){
      $col=$i % $cols; $row=[Math]::Floor($i/$cols)
      $x=[int][Math]::Floor($col*$bitmap.Width/$cols)
      $y=[int][Math]::Floor($row*$bitmap.Height/$rows)
      $w=[int][Math]::Floor(($col+1)*$bitmap.Width/$cols)-$x
      $h=[int][Math]::Floor(($row+1)*$bitmap.Height/$rows)-$y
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
        $file=$group.Files[$i]+'.png'
        $dest.Save((Join-Path $OutputDirectory $file),[Drawing.Imaging.ImageFormat]::Png)
        Write-Output "$file ${tw}x${th} source ($x,$y,$w,$h)"
      }finally{$g.Dispose();$dest.Dispose();$crop.Dispose()}
    }
  }finally{$bitmap.Dispose()}
}
