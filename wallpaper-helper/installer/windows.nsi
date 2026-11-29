; ============================================================
; Bing 壁纸助手 —— Windows 安装脚本
;
; 安装内容：
;   %LOCALAPPDATA%\BingWallpaperHelper\bingwp.exe
; 注册协议：
;   HKCU\Software\Classes\bingwp  （当前用户级，无需管理员权限）
;
; 用当前用户级注册表而不是 HKCR/HKLM，这样安装时不会弹 UAC，
; 也不影响其他用户。
; ============================================================

Unicode true

!include "MUI2.nsh"
!include "x64.nsh"

!define APP_NAME "Bing 壁纸助手"
!define APP_ID "BingWallpaperHelper"
!define APP_EXE "bingwp.exe"
!define PROTOCOL "bingwp"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}"

Name "${APP_NAME}"
OutFile "..\dist-installer\BingWallpaperHelper-Setup.exe"
InstallDir "$LOCALAPPDATA\${APP_ID}"
InstallDirRegKey HKCU "${UNINST_KEY}" "InstallLocation"
RequestExecutionLevel user
ShowInstDetails show

; ---------- 界面 ----------
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "安装 ${APP_NAME}"
!define MUI_WELCOMEPAGE_TEXT "安装后，在 Bing 壁纸网页上点击「设为桌面壁纸」，壁纸就会自动切换。$\r$\n$\r$\n首次点击时浏览器会询问「是否打开 Bing 壁纸助手」，勾选「始终允许」后不再提示。"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "安装完成"
!define MUI_FINISHPAGE_TEXT "现在回到网页，点击任意壁纸上的「设为壁纸」按钮即可。"
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "SimpChinese"

; ---------- 安装 ----------
Section "Install"
  SetOutPath "$INSTDIR"

  ; 主程序：优先用构建产物，缺失时直接报错
  !if /FILEEXISTS "..\build\bingwp-windows-amd64.exe"
    File /oname=${APP_EXE} "..\build\bingwp-windows-amd64.exe"
  !else
    !error "缺少 ..\build\bingwp-windows-amd64.exe，请先运行 build.sh"
  !endif

  ; ---------- 注册协议 ----------
  ; command 值里的 %% 是 NSIS 的转义，最终写入的是 %1
  WriteRegStr HKCU "Software\Classes\${PROTOCOL}" "" "URL:Bing Wallpaper Protocol"
  WriteRegStr HKCU "Software\Classes\${PROTOCOL}" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\${PROTOCOL}\DefaultIcon" "" "$INSTDIR\${APP_EXE},0"
  WriteRegStr HKCU "Software\Classes\${PROTOCOL}\shell\open\command" "" '"$INSTDIR\${APP_EXE}" "%1"'

  ; 通知资源管理器协议已变更，无需重启即可生效
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'

  ; ---------- 卸载信息 ----------
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\${APP_EXE}"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "bing-wallpaper"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "1.0.0"
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1

  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'

  ; 开始菜单快捷方式（可选，主要方便用户手动测试）
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortcut "$SMPROGRAMS\${APP_NAME}\卸载 ${APP_NAME}.lnk" "$INSTDIR\uninstall.exe"
SectionEnd

; ---------- 卸载 ----------
Section "Uninstall"
  ; 先删协议注册，避免卸载后网页还能调起
  DeleteRegKey HKCU "Software\Classes\${PROTOCOL}"
  DeleteRegKey HKCU "${UNINST_KEY}"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'

  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"

  Delete "$SMPROGRAMS\${APP_NAME}\卸载 ${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"

  ; 注意：不删除用户已下载的壁纸（我的图片\BingWallpaper）
SectionEnd

Function .onInit
  ; 64 位系统也注册到 64 位视图，保持一致
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Function un.onInit
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd
