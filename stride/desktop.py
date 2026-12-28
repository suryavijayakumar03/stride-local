"""Primary-display capture and a deliberately small desktop action adapter."""
import base64
import io
import platform
import time
from dataclasses import dataclass

from .policy import UserError, pixel_point


@dataclass
class Frame:
    image: object
    target: str
    width: int
    height: int

    def preview(self):
        buffer = io.BytesIO()
        self.image.save(buffer, format="JPEG", quality=85)
        return base64.b64encode(buffer.getvalue()).decode("ascii")


def foreground_target():
    if platform.system() == "Darwin":
        from AppKit import NSWorkspace
        app = NSWorkspace.sharedWorkspace().frontmostApplication()
        return f"{app.processIdentifier()}:{app.localizedName()}"
    if platform.system() == "Windows":
        import ctypes
        from ctypes import wintypes
        user32 = ctypes.windll.user32
        user32.GetForegroundWindow.restype = wintypes.HWND
        handle = user32.GetForegroundWindow()
        return str(handle)
    raise UserError("Desktop actions currently support macOS and Windows only.")


class Desktop:
    def capture(self):
        try:
            import mss
            import pyautogui
            from PIL import Image
            before = foreground_target()
            width, height = pyautogui.size()
            with mss.mss() as sct:
                monitors = sct.monitors[1:]
                monitor = next((m for m in monitors if m["left"] == 0 and m["top"] == 0), None)
                if monitor is None:
                    raise UserError("Could not identify your primary screen. Use one display for this beta.")
                shot = sct.grab(monitor)
                image = Image.frombytes("RGB", shot.size, shot.rgb)
            image.thumbnail((1280, 900))
            if before != foreground_target():
                raise UserError("The active app changed during capture. Please try again.")
            return Frame(image, before, width, height)
        except UserError:
            raise
        except Exception as exc:
            raise UserError("Screen capture failed. On Mac, allow Screen Recording for your terminal or Stride, then restart it.") from exc

    def unchanged(self, previous, current):
        from PIL import ImageChops, ImageStat
        if (previous.target, previous.width, previous.height) != (current.target, current.width, current.height):
            return False
        a = previous.image.resize((320, 200)).convert("RGB")
        b = current.image.resize((320, 200)).convert("RGB")
        # This is a best-effort guard, not a proof that a target stayed safe.
        return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3 < 6

    def execute(self, action, frame, cancelled):
        import pyautogui as gui
        gui.FAILSAFE = True
        gui.PAUSE = 0.15
        if cancelled.is_set():
            return
        if foreground_target() != frame.target:
            raise UserError("The active app changed. Nothing was executed; take a new look.")
        kind = action["kind"]
        try:
            if kind in ("click", "double_click"):
                x, y = pixel_point(action, frame.width, frame.height)
                gui.click(x, y, clicks=2 if kind == "double_click" else 1, interval=0.12)
            elif kind == "type":
                import pyperclip
                # Preserve text clipboard contents. Rich clipboard formats cannot be restored.
                old = pyperclip.paste()
                try:
                    pyperclip.copy(action["text"])
                    if not cancelled.is_set():
                        gui.hotkey("command" if platform.system() == "Darwin" else "ctrl", "v")
                        time.sleep(0.25)
                finally:
                    if pyperclip.paste() == action["text"]:
                        pyperclip.copy(old)
            elif kind == "hotkey":
                modifier = "command" if platform.system() == "Darwin" else "ctrl"
                shortcuts = {
                    "copy": [modifier, "c"], "paste": [modifier, "v"], "select_all": [modifier, "a"],
                    "undo": [modifier, "z"], "redo": [modifier, "shift", "z"] if modifier == "command" else [modifier, "y"],
                    "save": [modifier, "s"], "find": [modifier, "f"], "shift_tab": ["shift", "tab"],
                }
                gui.hotkey(*shortcuts.get(action["shortcut"], [action["shortcut"]]))
            elif kind == "scroll":
                gui.scroll(action["amount"])
            elif kind == "wait":
                cancelled.wait(1)
        except gui.FailSafeException as exc:
            raise UserError("Stopped by the mouse-corner fail-safe. Move your mouse away from the corner to continue.") from exc
        except Exception as exc:
            raise UserError("The action could not finish. Check Accessibility permissions and inspect the target app before retrying.") from exc

