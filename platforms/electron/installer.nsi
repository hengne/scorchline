; Scorchline installer for Windows 10/11 x64 (per-user, no admin rights needed)
Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
Name "$(GAME)"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Scorchline"
InstallDirRegKey HKCU "Software\Scorchline" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "$(GAME) ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Scorchline"
VIAddVersionKey "FileDescription" "Scorchline Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "© 2026 Hengne Li"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\Scorchline.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "French"
LangString GAME ${LANG_SIMPCHINESE} "灼沙防线"
LangString NEED64 ${LANG_SIMPCHINESE} "灼沙防线需要 64 位 Windows 10 或 11。"
LangString UNNAME ${LANG_SIMPCHINESE} "卸载灼沙防线"
LangString GAME ${LANG_ENGLISH} "Scorchline"
LangString NEED64 ${LANG_ENGLISH} "Scorchline needs 64-bit Windows 10 or 11."
LangString UNNAME ${LANG_ENGLISH} "Uninstall Scorchline"
LangString GAME ${LANG_FRENCH} "Ligne Ardente"
LangString NEED64 ${LANG_FRENCH} "Ligne Ardente nécessite Windows 10 ou 11 en 64 bits."
LangString UNNAME ${LANG_FRENCH} "Désinstaller Ligne Ardente"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\Scorchline"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(NEED64)" /SD IDOK
    Abort
  ${EndIf}
FunctionEnd
Section "Scorchline"
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$DESKTOP\$(GAME).lnk" "$INSTDIR\Scorchline.exe"
  CreateDirectory "$SMPROGRAMS\Scorchline"
  CreateShortCut "$SMPROGRAMS\Scorchline\$(GAME).lnk" "$INSTDIR\Scorchline.exe"
  CreateShortCut "$SMPROGRAMS\Scorchline\$(UNNAME).lnk" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Scorchline" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UN}" "DisplayName" "$(GAME)"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UN}" "Publisher" "Hengne Li"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Scorchline.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UN}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  ; remove only files this installer put there
  !include "${UNLIST}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\Scorchline.lnk"
  Delete "$DESKTOP\灼沙防线.lnk"
  Delete "$DESKTOP\Ligne Ardente.lnk"
  Delete "$SMPROGRAMS\Scorchline\Scorchline.lnk"
  Delete "$SMPROGRAMS\Scorchline\灼沙防线.lnk"
  Delete "$SMPROGRAMS\Scorchline\Ligne Ardente.lnk"
  Delete "$SMPROGRAMS\Scorchline\卸载灼沙防线.lnk"
  Delete "$SMPROGRAMS\Scorchline\Uninstall Scorchline.lnk"
  Delete "$SMPROGRAMS\Scorchline\Désinstaller Ligne Ardente.lnk"
  RMDir "$SMPROGRAMS\Scorchline"
  DeleteRegKey HKCU "${UN}"
  DeleteRegKey HKCU "Software\Scorchline"
SectionEnd
