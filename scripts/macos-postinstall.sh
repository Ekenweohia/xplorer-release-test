#!/bin/bash
# scripts/macos-postinstall.sh

# install the Single‑App kiosk profile
profiles install -path "$(dirname "$0")/../assets/SparkXplorer.mobileconfig" -user

#  — **do not** auto‑launch at login
# app.setLoginItemSettings belongs in main.js only if you want auto‑launch;
# remove that line so SparkXplorer starts only when the user opens it.
