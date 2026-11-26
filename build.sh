#!/bin/bash
# Copies the notch itself (the same code the Electron Isle uses) and the styles into the site, so the live notch on the
# page is the real thing. Run after changing ~/isle-electron/ui or lib/styles.js. Nothing is uploaded.
set -e
cd "$(dirname "$0")"
SRC="$HOME/isle-electron"
cp "$SRC/ui/notch.js" "$SRC/ui/notch.css" "$SRC/ui/motion.css" "$SRC/ui/icons.js" .
node -e "const s=require('$SRC/lib/styles.js').BUILT_IN; require('fs').writeFileSync('styles.js','// The 14 built-in styles (copied from the app by build.sh).\nwindow.ISLE_STYLES = '+JSON.stringify(s)+';\n')"
python3 - <<'PY'
from PIL import Image
import os
src=os.path.expanduser('~/isle/logo/isle-app-icon-1024.png')
im=Image.open(src).convert('RGBA')
for n in (180,512): im.resize((n,n),Image.LANCZOS).save(f'icon-{n}.png')
im.resize((64,64),Image.LANCZOS).save('favicon.png')
PY
cp "$HOME/isle/logo/isle-logo.svg" logo.svg
echo "copied: $(ls | tr '\n' ' ')"
