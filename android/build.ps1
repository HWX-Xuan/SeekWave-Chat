param([string]$Sdk=$env:ANDROID_HOME,[string]$Tools='35.0.0',[string]$Platform='android-35')
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\.."
function Invoke-Checked($program,[string[]]$parameters){
 & $program @parameters
 if($LASTEXITCODE -ne 0){throw "$program failed ($LASTEXITCODE)"}
}
$bt=Join-Path $Sdk "build-tools\$Tools"
$jar=Join-Path $Sdk "platforms\$Platform\android.jar"
if(!(Test-Path $bt)){$bt=Join-Path $Sdk 'android-15'}
if(!(Test-Path $jar)){$jar=Join-Path $Sdk 'android-35\android.jar'}
if(!(Test-Path dist\app.js)){throw "Run npm run build first"}
New-Item -ItemType Directory -Force out | Out-Null
$tmp="out\build-"+[guid]::NewGuid().ToString('N')
New-Item -ItemType Directory -Force "$tmp\classes" | Out-Null
Invoke-Checked "$bt\aapt2.exe" @('compile','--dir','android/res','-o',"$tmp\res.zip")
Invoke-Checked "$bt\aapt2.exe" @('link','-o',"$tmp\base.apk",'-I',$jar,'--manifest','android/AndroidManifest.xml','-A','dist',"$tmp\res.zip")
Invoke-Checked javac @('-J-Duser.language=en','--release','8','-Xlint:-options','-encoding','UTF-8','-classpath',$jar,'-d',"$tmp\classes",'android/MainActivity.java')
Invoke-Checked jar @('cf',"$tmp\app.jar",'-C',"$tmp\classes",'.')
Invoke-Checked java @('-cp',"$bt\lib\d8.jar",'com.android.tools.r8.D8','--min-api','26','--lib',$jar,'--output',$tmp,"$tmp\app.jar")
Invoke-Checked jar @('uf',"$tmp\base.apk",'-C',$tmp,'classes.dex')
Invoke-Checked "$bt\zipalign.exe" @('-f','4',"$tmp\base.apk","$tmp\aligned.apk")
$config=Join-Path $PSScriptRoot 'signing.local'
if(Test-Path -LiteralPath $config){
 $dir=(Get-Content -LiteralPath $config -Raw).Trim()
 $key=Join-Path $dir 'release.jks'
 $secret=Get-Content -LiteralPath (Join-Path $dir 'password.dpapi') | ConvertTo-SecureString
 $previous=$env:SEEKWAVE_STORE_PASS
 try{
  $env:SEEKWAVE_STORE_PASS=[Net.NetworkCredential]::new('',$secret).Password
  Invoke-Checked java @('-jar',"$bt\lib\apksigner.jar",'sign','--ks',$key,'--ks-key-alias','release','--ks-pass','env:SEEKWAVE_STORE_PASS','--out','out\SeekWave.apk',"$tmp\aligned.apk")
 }finally{
  $env:SEEKWAVE_STORE_PASS=$previous
  $secret.Dispose()
 }
}else{
 if(!(Test-Path 'out\local.keystore')){
  Invoke-Checked keytool @('-genkeypair','-keystore','out\local.keystore','-storepass','android','-keypass','android','-alias','local','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=SeekWave Local Test')
 }
 Invoke-Checked java @('-jar',"$bt\lib\apksigner.jar",'sign','--ks','out\local.keystore','--ks-pass','pass:android','--out','out\SeekWave.apk',"$tmp\aligned.apk")
}
Invoke-Checked java @('-jar',"$bt\lib\apksigner.jar",'verify','--verbose','out\SeekWave.apk')
