# Устанавливает JDK 21 (Temurin), Gradle 8.14.3 и Android SDK (cmdline-tools, platform-tools, platform 36, build-tools 36) в папки пользователя — без прав администратора и без правки PATH.
# JDK → %LOCALAPPDATA%\Aurum\toolchain\jdk-21, SDK → %LOCALAPPDATA%\Android\Sdk (стандартное место, Android Studio его подхватит).
# Удалить: снести эти папки.
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$tool = Join-Path $env:LOCALAPPDATA "Aurum\toolchain"
$sdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$dl = Join-Path $tool "downloads"
New-Item -ItemType Directory -Force $tool, $sdk, $dl | Out-Null

# --- JDK 21 ---
$jdkDir = Join-Path $tool "jdk-21"
if (-not (Test-Path (Join-Path $jdkDir "bin\java.exe"))) {
  $zip = Join-Path $dl "temurin-21.zip"
  if (-not (Test-Path $zip)) {
    Write-Host "[jdk] скачиваю Temurin 21…"
    curl.exe -sSL -o $zip "https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk"
  }
  Write-Host "[jdk] распаковываю…"
  $tmp = Join-Path $dl "jdk-tmp"; if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Expand-Archive -Path $zip -DestinationPath $tmp -Force
  $inner = Get-ChildItem $tmp | Where-Object { $_.PSIsContainer } | Select-Object -First 1
  if (Test-Path $jdkDir) { Remove-Item -Recurse -Force $jdkDir }
  Move-Item $inner.FullName $jdkDir
  Remove-Item -Recurse -Force $tmp
}
$env:JAVA_HOME = $jdkDir
$env:Path = "$jdkDir\bin;$env:Path"
& "$jdkDir\bin\java.exe" -version

# --- Gradle 8.14.3 (та же версия, что в android/gradle/wrapper) — curl с докачкой надёжнее wrapper'а на медленной сети ---
$gradleDir = Join-Path $tool "gradle"
if (-not (Test-Path (Join-Path $gradleDir "bin\gradle.bat"))) {
  $zip = Join-Path $dl "gradle-8.14.3-bin.zip"
  Write-Host "[gradle] скачиваю gradle-8.14.3-bin.zip…"
  curl.exe -sSL --retry 20 --retry-all-errors --retry-delay 5 -C - -o $zip "https://services.gradle.org/distributions/gradle-8.14.3-bin.zip"
  Write-Host "[gradle] распаковываю…"
  $tmp = Join-Path $dl "gradle-tmp"; if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Expand-Archive -Path $zip -DestinationPath $tmp -Force
  $inner = Get-ChildItem $tmp | Where-Object { $_.PSIsContainer } | Select-Object -First 1
  if (Test-Path $gradleDir) { Remove-Item -Recurse -Force $gradleDir }
  Move-Item $inner.FullName $gradleDir
  Remove-Item -Recurse -Force $tmp
}

# --- Android cmdline-tools ---
$cmdline = Join-Path $sdk "cmdline-tools\latest"
if (-not (Test-Path (Join-Path $cmdline "bin\sdkmanager.bat"))) {
  $page = curl.exe -sL https://developer.android.com/studio
  $name = ([regex]::Matches($page, "commandlinetools-win-\d+_latest\.zip") | Select-Object -First 1).Value
  if (-not $name) { $name = "commandlinetools-win-15859902_latest.zip" }
  $zip = Join-Path $dl $name
  if (-not (Test-Path $zip)) {
    Write-Host "[sdk] скачиваю $name…"
    curl.exe -sSL -o $zip "https://dl.google.com/android/repository/$name"
  }
  Write-Host "[sdk] распаковываю cmdline-tools…"
  $tmp = Join-Path $dl "cmdline-tmp"; if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Expand-Archive -Path $zip -DestinationPath $tmp -Force
  New-Item -ItemType Directory -Force (Split-Path $cmdline) | Out-Null
  if (Test-Path $cmdline) { Remove-Item -Recurse -Force $cmdline }
  Move-Item (Join-Path $tmp "cmdline-tools") $cmdline
  Remove-Item -Recurse -Force $tmp
}

# --- пакеты SDK ---
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$sdkmanager = Join-Path $cmdline "bin\sdkmanager.bat"
Write-Host "[sdk] принимаю лицензии…"
# лицензии: sdkmanager читает ответы из stdin — подаём через cmd, PowerShell-пайп он не видит
cmd /c "echo y& echo y& echo y& echo y& echo y& echo y& echo y& echo y& echo y& echo y" | & $sdkmanager --sdk_root=$sdk --licenses | Out-Null
if (-not (Test-Path (Join-Path $sdk "licenses/android-sdk-license"))) { Write-Host "[sdk] лицензии не приняты — выполни в Git Bash: yes | `"$sdkmanager`" --sdk_root=`"$sdk`" --licenses" }
Write-Host "[sdk] ставлю platform-tools, platforms;android-36, build-tools;36.0.0 (Capacitor 8)…"
& $sdkmanager --sdk_root=$sdk "platform-tools" "platforms;android-36" "build-tools;36.0.0"
Write-Host "[sdk] готово:"
Get-ChildItem $sdk | Select-Object -ExpandProperty Name
Write-Host "JAVA_HOME=$jdkDir"
Write-Host "ANDROID_HOME=$sdk"
