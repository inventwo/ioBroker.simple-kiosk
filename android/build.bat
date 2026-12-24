@echo off
setlocal
if "%JAVA_HOME%"=="" set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "PATH=%JAVA_HOME%\bin;%PATH%"
call "%~dp0gradlew.bat" assembleRelease
if errorlevel 1 (
  echo Wrapper-Build fehlgeschlagen, versuche lokale Gradle-Installation ...
  call "%USERPROFILE%\.gradle\wrapper\dists\gradle-8.14.4-all\231zbbez8dqwqz4pvbcxtcw84\gradle-8.14.4\bin\gradle.bat" -p "%~dp0." assembleRelease
  if errorlevel 1 exit /b 1
)
if not exist "%~dp0..\apk" mkdir "%~dp0..\apk"
copy /Y "%~dp0app\build\outputs\apk\release\app-release.apk" "%~dp0..\apk\Simple-Kiosk.apk" >nul
echo.
echo Fertig: %~dp0..\apk\Simple-Kiosk.apk
endlocal
