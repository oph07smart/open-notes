; Let Chromium's sandboxed helper processes read the app folder.
; Some Windows builds don't grant this to per-user install folders, which makes the
; GPU process fail to load its DLLs and the app close on launch. Chrome's own installer
; grants the same read/execute right to ALL APPLICATION PACKAGES (S-1-15-2-1).
!macro customInstall
  nsExec::ExecToLog 'icacls "$INSTDIR" /grant *S-1-15-2-1:(OI)(CI)(RX) /T /Q'
!macroend
