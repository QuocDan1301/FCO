param([string]$SourceDirectory=(Join-Path $PSScriptRoot '../anhthebongda/collection-themes-31-source'))
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$output=Join-Path $PSScriptRoot '../public/collection-3d/assets'
foreach($n in @('01','02','03','04','05','back')){
  $source=Join-Path $SourceDirectory ('bl-'+$n+'.png')
  if(!(Test-Path -LiteralPath $source)){Write-Warning "Pending Secret artwork: $n";continue}
  $im=[Drawing.Image]::FromFile((Resolve-Path -LiteralPath $source).Path)
  $dest=[Drawing.Bitmap]::new(1096,1380,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g=[Drawing.Graphics]::FromImage($dest)
  try{
    if([Math]::Abs(($im.Width/$im.Height)/(1096/1380)-1) -gt .09){throw "Invalid Secret artwork geometry: $n"}
    $g.Clear([Drawing.Color]::Black)
    $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($im,[Drawing.Rectangle]::new(0,0,1096,1380))
    $name=if($n -eq 'back'){'tfc-secret-back.png'}else{"BL-$n-Front.png"}
    $dest.Save((Join-Path $output $name),[Drawing.Imaging.ImageFormat]::Png)
    Write-Output "$name 1096x1380"
  }finally{$g.Dispose();$dest.Dispose();$im.Dispose()}
}
