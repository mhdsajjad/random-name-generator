# পিসির সাহায্যকারী: ওয়েবসাইট নিজে Windows-এর ভলিউম, মনিটরের উজ্জ্বলতা বা রেকর্ডার ধরতে পারে না,
# তাই এই ছোট প্রোগ্রাম পিসিতে চুপচাপ চলে আর সাইটের কথা শুনে কাজটা করে।
# চালু: ডাবল ক্লিক (কোনো জানালা খোলে না)। লাগে: pip install pycaw
# ঠিকানা: /volume, /brightness, /recorder, আর /rewrite (Claude দিয়ে লেখা ঠিক করা)
# GET = এখন কত (0 থেকে 1), POST = নতুন মান (রেকর্ডারে 1 = শুরু, 0 = থামাও ও সেভ)

import ctypes
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from ctypes import wintypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import comtypes
from pycaw.constants import EDataFlow, ERole
from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume

PORT = 5599
HOST = f"127.0.0.1:{PORT}"
# শুধু এই সাইটগুলোর কথা শুনবে, অন্য কোনো ওয়েবসাইট পিসি ধরতে পারবে না
ALLOWED = {"https://mhdsajjad.github.io", "http://127.0.0.1:5547"}
RECORDER = r"D:\Conversation Record\_app\recorder.pyw"
RECORDER_MUTEX = "Local\\ConversationRecorderMutex"  # রেকর্ডার চললে Windows-এ এই নামটা থাকে


def volume(new=None):
    comtypes.CoInitialize()  # প্রতিটা অনুরোধ আলাদা thread-এ চলে
    try:
        return _volume(new)
    finally:
        comtypes.CoUninitialize()


def _volume(new):
    # প্রতিবার নতুন করে খুঁজি, যাতে হেডফোন বদলালেও চলে। GetSpeakers() এর চেয়ে ৩০ গুণ ধীর
    speaker = AudioUtilities.GetDeviceEnumerator().GetDefaultAudioEndpoint(
        EDataFlow.eRender.value, ERole.eMultimedia.value)
    vol = speaker.Activate(IAudioEndpointVolume._iid_, comtypes.CLSCTX_ALL, None).QueryInterface(IAudioEndpointVolume)
    if new is not None:
        vol.SetMasterVolumeLevelScalar(new, None)
        vol.SetMute(0, None)  # ভলিউম নাড়লে মিউট খুলে যায়
    return vol.GetMasterVolumeLevelScalar()


# ----- মনিটরের উজ্জ্বলতা: তারের ভেতর দিয়ে মনিটরের নিজের সেটিং বদলায় (DDC/CI) -----
class Monitor(ctypes.Structure):
    _fields_ = [("handle", wintypes.HANDLE), ("name", wintypes.WCHAR * 128)]


user32, dxva2 = ctypes.WinDLL("user32"), ctypes.WinDLL("dxva2")
kernel32 = ctypes.WinDLL("kernel32")
kernel32.OpenMutexW.restype = wintypes.HANDLE
MonitorProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HMONITOR, wintypes.HDC, wintypes.LPVOID, wintypes.LPARAM)
monitor_lock = threading.Lock()  # মনিটর একসাথে দুটো কথা বোঝে না


def brightness(new=None):
    with monitor_lock:
        screens = []
        user32.EnumDisplayMonitors(None, None, MonitorProc(lambda h, *_: screens.append(h) or True), 0)
        found = None
        for screen in screens:
            count = wintypes.DWORD()
            dxva2.GetNumberOfPhysicalMonitorsFromHMONITOR(wintypes.HMONITOR(screen), ctypes.byref(count))
            monitors = (Monitor * count.value)()
            if not dxva2.GetPhysicalMonitorsFromHMONITOR(wintypes.HMONITOR(screen), count, monitors):
                continue
            for m in monitors:
                level = one_monitor(wintypes.HANDLE(m.handle), new)
                found = level if found is None else found
            dxva2.DestroyPhysicalMonitors(count, monitors)
        if found is None:
            raise OSError("কোনো মনিটর উজ্জ্বলতা বদলাতে দেয় না")
        return found


def one_monitor(handle, new):
    low, now, high = wintypes.DWORD(), wintypes.DWORD(), wintypes.DWORD()
    for _ in range(3):  # মনিটর মাঝে মাঝে প্রথমবার সাড়া দেয় না
        if not dxva2.GetMonitorBrightness(handle, *map(ctypes.byref, (low, now, high))) or high.value <= low.value:
            continue
        span = high.value - low.value
        if new is None:
            return (now.value - low.value) / span
        if dxva2.SetMonitorBrightness(handle, wintypes.DWORD(low.value + round(new * span))):
            return new
    return None


# ----- কনভারসেশন রেকর্ডার: একবার চালালে শুরু, আবার চালালে থামে আর সেভ হয় -----
recorder_lock = threading.Lock()


def recording():
    handle = kernel32.OpenMutexW(0x00100000, False, RECORDER_MUTEX)
    if handle:
        kernel32.CloseHandle(wintypes.HANDLE(handle))
    return bool(handle)


def recorder(new=None):
    if new is not None:
        want = new >= 0.5
        with recorder_lock:  # দ্রুত দুবার চাপলে যেন শুরু হয়েই থেমে না যায়
            if recording() != want:
                if not os.path.exists(RECORDER):
                    raise OSError("recorder.pyw নেই")
                subprocess.Popen([sys.executable, RECORDER], cwd=os.path.dirname(RECORDER))
                end = time.monotonic() + 20  # বড় রেকর্ড সেভ হতে একটু সময় লাগে
                while recording() != want and time.monotonic() < end:
                    time.sleep(0.1)
    return float(recording())


# ----- Claude দিয়ে লেখা ঠিক করা: পিসির Claude, নিজের সাবস্ক্রিপশনে (API key লাগে না) -----
def find_claude():
    # PATH-এ না থাকলে Claude ডেস্কটপ অ্যাপের ভেতরেরটা (নতুন ভার্সন আগে)
    pattern = os.path.join(os.environ["LOCALAPPDATA"], "Claude-Data", "*", "claude-code", "*", "*", "claude.exe")
    found = shutil.which("claude") or max(glob.glob(pattern), key=os.path.getmtime, default=None)
    if not found:
        raise OSError("claude.exe নেই")
    return found


def rewrite(text, system):
    # ANTHROPIC_API_KEY থাকলে আলাদা টাকা কাটত, তাই বাদ
    env = {k: v for k, v in os.environ.items() if not k.startswith(("CLAUDE", "ANTHROPIC"))}
    done = subprocess.run(
        [find_claude(), "-p", "--model", "sonnet", "--tools", "", "--system-prompt", system,
         "--no-session-persistence", "--setting-sources", ""],
        input=text, capture_output=True, encoding="utf-8", timeout=90, env=env,
        cwd=tempfile.gettempdir(), creationflags=subprocess.CREATE_NO_WINDOW)
    if done.returncode or not done.stdout.strip():
        raise OSError("Claude উত্তর দেয়নি")
    return done.stdout.strip()


DEVICES = {"/volume": volume, "/brightness": brightness, "/recorder": recorder}


class Handler(BaseHTTPRequestHandler):
    timeout = 5

    def reply(self, code, data=None):
        self.send_response(code)
        if self.headers.get("Origin") in ALLOWED:
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if data is not None:
            self.wfile.write(json.dumps(data).encode())

    def allowed(self, *more):
        return (self.path in (*DEVICES, *more) and self.headers.get("Host") == HOST
                and self.headers.get("Origin") in ALLOWED)

    def answer(self, new=None):
        try:
            value = DEVICES[self.path](new)
        except (OSError, comtypes.COMError):  # মনিটর, স্পিকার বা রেকর্ডার পাওয়া যায়নি
            return self.reply(503)
        self.reply(200, {self.path[1:]: value})

    def do_OPTIONS(self):
        self.reply(204 if self.allowed("/rewrite") else 403)

    def do_GET(self):
        self.answer() if self.allowed() else self.reply(403)

    def do_POST(self):
        if not self.allowed("/rewrite"):
            return self.reply(403)
        if self.path == "/rewrite":
            return self.do_rewrite()
        try:
            new = float(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 32)))
        except ValueError:
            return self.reply(400)
        if not 0 <= new <= 1:  # nan-ও এখানে আটকায়
            return self.reply(400)
        self.answer(new)

    def do_rewrite(self):
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 100_000:
                return self.reply(400)
            body = json.loads(self.rfile.read(size))
            text, system = str(body["text"]), str(body["system"])[:8000]
        except (ValueError, KeyError, TypeError):
            return self.reply(400)
        try:
            self.reply(200, {"rewrite": rewrite(text, system)})
        except (OSError, subprocess.SubprocessError):  # Claude নেই, লগইন নেই বা দেরি হলো
            self.reply(503)

    def log_message(self, *args):
        pass  # pythonw-এ লেখার জায়গা নেই


class Server(ThreadingHTTPServer):
    allow_reuse_address = False  # দুবার চালালে দ্বিতীয়টা নিজে বন্ধ হয়


if __name__ == "__main__":
    try:
        server = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        raise SystemExit  # আগে থেকেই চলছে
    server.serve_forever()
