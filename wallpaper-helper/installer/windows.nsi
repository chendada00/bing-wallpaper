
; ============================================================
; Bing 壁纸助手 —— Windows 安装脚本
;
; 安装内容：
;   %LOCALAPPDATA%\BingWallpaperHelper\bingwp.exe
;
; 注册协议：
;   HKCU\Software\Classes\bingwp
; ============================================================

Unicode true

!include "MUI2.nsh"
!include "x64.nsh"

!ifndef APP_VERSION
  !define APP_VERSION "1.0.0"
!endif

!define APP_NAME "Bing 壁纸助手"
!define APP_ID "BingWallpaperHelper"
!define APP_EXE "bingwp.exe"
!define PROTOCOL "bingwp"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}"

Name "${APP_NAME} v${APP_VERSION}"
OutFile "..\dist-installer\BingWallpaperHelper-Setup-v${APP_VERSION}.exe"
; Windows 文件属性中的版本信息
VIProductVersion "${APP_VERSION}.0"

VIAddVersionKey "ProductName" "${APP_NAME}"
VIAddVersionKey "ProductVersion" "${APP_VERSION}"
VIAddVersionKey "FileVersion" "${APP_VERSION}"
VIAddVersionKey "FileDescription" "${APP_NAME} 安装程序"
VIAddVersionKey "CompanyName" "Bing Wallpaper"
InstallDir "$LOCALAPPDATA\${APP_ID}"
InstallDirRegKey HKCU "${UNINST_KEY}" "InstallLocation"
RequestExecutionLevel user
ShowInstDetails show

; ---------- 界面 ----------

!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "安装 ${APP_NAME}"
!define MUI_WELCOMEPAGE_TEXT "版本：v${APP_VERSION}$\r$\n$\r$\n安装后，在 Bing 壁纸网页上点击「设为桌面壁纸」，壁纸就会自动切换。$\r$\n$\r$\n首次点击时浏览器会询问是否打开 Bing 壁纸助手，勾选「始终允许」后不再提示。"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "安装完成 · v${APP_VERSION}"
!define MUI_FINISHPAGE_TEXT "Bing 壁纸助手 v${APP_VERSION} 已安装。$\r$\n$\r$\n现在回到网页，点击任意壁纸上的「设为壁纸」按钮即可。"

!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "SimpChinese"

; ---------- 安装 ----------

Section "Install"

  SetOutPath "$INSTDIR"

  ; 主程序
  !if /FILEEXISTS "..\build\bingwp-windows-amd64.exe"
    File /oname=${APP_EXE} "..\build\bingwp-windows-amd64.exe"
  !else
    !error "缺少 ..\build\bingwp-windows-amd64.exe，请先运行 build.sh"
  !endif

  ; ---------- 注册协议 ----------

  WriteRegStr HKCU "Software\Classes\${PROTOCOL}" "" "URL:Bing Wallpaper Protocol"
  WriteRegStr HKCU "Software\Classes\${PROTOCOL}" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\${PROTOCOL}\DefaultIcon" "" "$INSTDIR\${APP_EXE},0"
  WriteRegStr HKCU "Software\Classes\${PROTOCOL}\shell\open\command" "" '"$INSTDIR\${APP_EXE}" "%1"'

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'

  ; ---------- 卸载信息 ----------

  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\${APP_EXE}"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "bing-wallpaper"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1

  WriteUninstaller "$INSTDIR\uninstall.exe"

  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'

  ; 开始菜单快捷方式
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortcut "$SMPROGRAMS\${APP_NAME}\卸载 ${APP_NAME}.lnk" "$INSTDIR\uninstall.exe"

SectionEnd

; ---------- 卸载 ----------

Section "Uninstall"

  DeleteRegKey HKCU "Software\Classes\${PROTOCOL}"
  DeleteRegKey HKCU "${UNINST_KEY}"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'

  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\uninstall.exe"

  RMDir "$INSTDIR"

  Delete "$SMPROGRAMS\${APP_NAME}\卸载 ${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"

  ; 不删除用户已经下载的壁纸

SectionEnd

Function .onInit

  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}

FunctionEnd

Function un.onInit

  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}

FunctionEnd
