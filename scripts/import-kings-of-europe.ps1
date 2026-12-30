param(
  [string]$SourceDirectory = (Join-Path $PSScriptRoot '../anhthebongda/kings-of-europe-source'),
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '../public/collection-3d/assets')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# The calibrated crops include the entire outer frame and a tiny black gutter.
# All output cards have exactly the same 548:690 aspect ratio. Legendary is 2x.
# Fit proportionally inside the target so footballers and trophies never stretch.
$groups = @(
  @{ Source='ke-common.png'; Dimensions=@(1371,1147); Cards=@(
    @{ File='KE-01-Celtic-1967.png'; Rect=@(4,4,448,563) },
    @{ File='KE-02-Aston-Villa-1982.png'; Rect=@(461,4,448,563) },
    @{ File='KE-03-Nottingham-Forest-1979.png'; Rect=@(918,4,448,563) },
    @{ File='KE-04-Steaua-Bucuresti-1986.png'; Rect=@(4,578,448,563) },
    @{ File='KE-05-PSV-Eindhoven-1988.png'; Rect=@(461,578,448,563) },
    @{ File='KE-06-Red-Star-Belgrade-1991.png'; Rect=@(918,578,448,563) }
  ) },
  @{ Source='ke-uncommon.png'; Dimensions=@(1118,1407); Cards=@(
    @{ File='KE-07-Olympique-Marseille-1993.png'; Rect=@(2,2,554,698) },
    @{ File='KE-08-Ajax-1995.png'; Rect=@(562,2,554,698) },
    @{ File='KE-09-Porto-2004.png'; Rect=@(2,706,554,698) },
    @{ File='KE-10-Chelsea-2012.png'; Rect=@(562,706,554,698) }
  ) },
  @{ Source='ke-rare-epic.png'; Dimensions=@(1118,1407); Cards=@(
    @{ File='KE-11-Liverpool-2005.png'; Rect=@(5,5,548,694) },
    @{ File='KE-12-Inter-Milan-2010.png'; Rect=@(564,5,548,694) },
    @{ File='KE-13-Manchester-United-1999.png'; Rect=@(5,709,548,694) },
    @{ File='KE-14-Barcelona-2009.png'; Rect=@(564,709,548,694) }
  ) },
  @{ Source='ke-legendary.png'; Dimensions=@(1118,1407); Cards=@(
    @{ File='KE-15-Real-Madrid-2017.png'; Rect=@(6,6,1107,1395); Scale=2 }
  ) }
)
foreach($group in $groups) {
  $source = (Resolve-Path -LiteralPath (Join-Path $SourceDirectory $group.Source)).Path
  $bitmap = [System.Drawing.Bitmap]::new($source)
  try {
    if($bitmap.Width -ne $group.Dimensions[0] -or $bitmap.Height -ne $group.Dimensions[1]){
      throw "Unexpected source dimensions: $($group.Source)"
    }
    foreach($card in $group.Cards){
      $x,$y,$w,$h=$card.Rect
      if($x -lt 0 -or $y -lt 0 -or $x+$w -gt $bitmap.Width -or $y+$h -gt $bitmap.Height){
        throw "Invalid crop for $($card.File)"
      }
      $factor=if($card.Scale){$card.Scale}else{1}
      $tw=548*$factor; $th=690*$factor
      $scale=[Math]::Min($tw/$w,$th/$h)
      $dw=$scale*$w; $dh=$scale*$h
      $dest=[System.Drawing.Bitmap]::new($tw,$th,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $crop=$bitmap.Clone([System.Drawing.Rectangle]::new($x,$y,$w,$h),[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $graphics=[System.Drawing.Graphics]::FromImage($dest)
      try{
        $graphics.Clear([System.Drawing.Color]::Black)
        $graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode=[System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.CompositingQuality=[System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $graphics.DrawImage($crop,[System.Drawing.RectangleF]::new(($tw-$dw)/2,($th-$dh)/2,$dw,$dh),[System.Drawing.RectangleF]::new(0,0,$w,$h),[System.Drawing.GraphicsUnit]::Pixel)
        $dest.Save((Join-Path $OutputDirectory $card.File),[System.Drawing.Imaging.ImageFormat]::Png)
        Write-Output "$($card.File): ${tw}x${th}"
      }finally{
        $graphics.Dispose();$crop.Dispose();$dest.Dispose()
      }
    }
  }finally{$bitmap.Dispose()}
}
Write-Output 'Imported 15 Kings of Europe cards.'
