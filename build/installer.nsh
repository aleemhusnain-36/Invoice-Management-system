; Force Control Panel / Apps list to use the main app icon.
!macro customInstall
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "DisplayIcon" "$INSTDIR\UmerInvoiceManager.exe"
!macroend
