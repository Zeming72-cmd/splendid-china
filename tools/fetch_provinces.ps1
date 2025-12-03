param(
  [Parameter(Mandatory=$true)][string]$AmapKey,
  [string]$Output = "$PSScriptRoot/../data/china_provinces.geojson"
)

$Endpoint = 'https://restapi.amap.com/v3/config/district'
$Adcodes = @('110000','120000','130000','140000','150000','210000','220000','230000','310000','320000','330000','340000','350000','360000','370000','410000','420000','430000','440000','450000','460000','500000','510000','520000','530000','540000','610000','620000','630000','640000','650000','710000','810000','820000')

function Invoke-Amap($keyword){
  $qs = "key=$AmapKey&keywords=$keyword&subdistrict=0&extensions=all"
  $url = "$Endpoint?$qs"
  $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 20
  return ($resp.Content | ConvertFrom-Json)
}

function PolylineToGeoJson($district){
  $polyline = $district.polyline
  if(-not $polyline){ return @{ type='Polygon'; coordinates=@() } }
  $parts = $polyline -split '\|'
  if($parts.Count -gt 1){
    $coords = @()
    foreach($part in $parts){
      $ring = @()
      foreach($pair in ($part -split ';')){
        if([string]::IsNullOrWhiteSpace($pair)){ continue }
        $xy = $pair -split ','
        $ring += ,@([double]$xy[0],[double]$xy[1])
      }
      $coords += ,@($ring)
    }
    return @{ type='MultiPolygon'; coordinates=@($coords | ForEach-Object { ,@($_) }) }
  } else {
    $ring = @()
    foreach($pair in ($parts[0] -split ';')){
      if([string]::IsNullOrWhiteSpace($pair)){ continue }
      $xy = $pair -split ','
      $ring += ,@([double]$xy[0],[double]$xy[1])
    }
    return @{ type='Polygon'; coordinates=@(@($ring)) }
  }
}

$features = @()
foreach($adcode in $Adcodes){
  try{
    $data = Invoke-Amap $adcode
    if(-not $data.districts -or $data.districts.Count -eq 0){ Write-Warning "[WARN] no data for $adcode"; continue }
    $name = $data.districts[0].name
    $gj = PolylineToGeoJson $data.districts[0]
    $feat = {
      type='Feature'; geometry=$gj; properties=@{ name=$name; adcode=$adcode; source='amap' }
    }
    $features += ,$feat
    Write-Host "[OK] $name ($adcode)" -ForegroundColor Green
    Start-Sleep -Milliseconds 180
  } catch {
    Write-Warning "[ERROR] failed $adcode : $_"
  }
}

$fc = @{ type='FeatureCollection'; features=$features }
[System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($Output)) | Out-Null
$json = $fc | ConvertTo-Json -Depth 8
Set-Content -Path $Output -Value $json -Encoding UTF8
Write-Host "[DONE] written $Output" -ForegroundColor Cyan
