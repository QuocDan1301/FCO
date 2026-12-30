param([string[]]$Codes)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$root=Join-Path $PSScriptRoot '../anhthebongda'
$catalog=Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot '../tools/collection-3d/collection-catalog.json') | ConvertFrom-Json
foreach($t in $catalog.themes | Where-Object {$_.code -in $Codes}){
  $dir=Join-Path $root ('collection-themes-{0:D2}-source' -f [int]$t.order)
  if(!(Test-Path -LiteralPath $dir)){continue}
  foreach($f in Get-ChildItem -LiteralPath $dir -Filter '*.b64'){
    $path=[IO.Path]::ChangeExtension($f.FullName,'.png')
    if(!(Test-Path -LiteralPath $path)){[IO.File]::WriteAllBytes($path,[Convert]::FromBase64String([IO.File]::ReadAllText($f.FullName)))}
  }
  $prefix=$t.code.ToLowerInvariant()
  $groups=@('common','uncommon','rare-epic','legendary')
  $layout=@{}
  $bitmap=[Drawing.Bitmap]::new(1400,1400);$g=[Drawing.Graphics]::FromImage($bitmap)
  try{
    $g.Clear([Drawing.Color]::FromArgb(24,24,24));$g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    for($i=0;$i -lt $groups.Count;$i++){
      $key=$prefix+'-'+$groups[$i];$path=Join-Path $dir ($key+'.png')
      if(!(Test-Path -LiteralPath $path)){Write-Warning "Missing $key";continue}
      $im=[Drawing.Image]::FromFile((Resolve-Path -LiteralPath $path).Path)
      try{
        $scale=[Math]::Min(700/$im.Width,700/$im.Height)
        $g.DrawImage($im,[Drawing.RectangleF]::new(($i%2)*700,[Math]::Floor($i/2)*700,$im.Width*$scale,$im.Height*$scale))
        Write-Output "$key $($im.Width)x$($im.Height)"
        # The known narrow grid from the generator has full rows and columns. It
        # can be registered after visual inspection with this bounded resample.
        $ratio=$im.Width/$im.Height
        if($i -ne 0 -and [Math]::Abs($ratio-548/690) -gt .045 -and [Math]::Abs($ratio/(548/690)-1) -le .09){
          $layout[$key]=@{yBoundaries=if($i -eq 3){@(0,$im.Height)}else{@(0,[Math]::Floor($im.Height/2),$im.Height)};fit='fill'}
        }
      }finally{$im.Dispose()}
    }
    $bitmap.Save((Join-Path $dir 'review.png'),[Drawing.Imaging.ImageFormat]::Png)
    if($layout.Count -gt 0){
      $layoutPath=Join-Path $dir 'sheet-layout.json'
      if(Test-Path -LiteralPath $layoutPath){
        $existing=Get-Content -Raw -Encoding UTF8 -LiteralPath $layoutPath|ConvertFrom-Json
        foreach($p in $existing.PSObject.Properties){$layout[$p.Name]=$p.Value}
      }
      [IO.File]::WriteAllText($layoutPath,($layout|ConvertTo-Json -Depth 7),[Text.UTF8Encoding]::new($false))
    }
  }finally{$g.Dispose();$bitmap.Dispose()}
}
