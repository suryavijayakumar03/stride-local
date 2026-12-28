"""Run with the project Python after installing PyInstaller."""
from pathlib import Path
import subprocess
import sys

root=Path(__file__).resolve().parent.parent
command=[sys.executable,'-m','PyInstaller','--noconfirm','--clean','--onedir',
         '--name','stride-server','--paths',str(root),'--add-data',f'{root / "ui"}:ui',
         '--collect-submodules','mss','--hidden-import','pyautogui','--hidden-import','pyperclip',
         '--hidden-import','PIL.Image','--hidden-import','PIL.ImageChops','--hidden-import','PIL.ImageStat']
command+=['--hidden-import','stride.studio','--collect-all','vosk','--collect-all','_sounddevice_data']
if sys.platform=='darwin':
    command+=['--hidden-import','AppKit','--hidden-import','Quartz']
command+=[str(root/'scripts/server_entry.py')]
subprocess.run(command,cwd=root,check=True)

