# পিসির সাহায্যকারী: ওয়েবসাইট নিজে Windows-এর ভলিউম, মনিটরের উজ্জ্বলতা বা রেকর্ডার ধরতে পারে না,
# তাই এই ছোট প্রোগ্রাম পিসিতে চুপচাপ চলে আর সাইটের কথা শুনে কাজটা করে।
# চালু: ডাবল ক্লিক (কোনো জানালা খোলে না)। লাগে: pip install pycaw
# ঠিকানা: /volume, /brightness, /ip (GET = এখন কত, 0 থেকে 1; POST = নতুন মান),
# /record (GET = অবস্থা, POST = RECORD_JOBS-এর একটা কাজ), /rewrite (Claude দিয়ে লেখা ঠিক করা),
# /phone (GET = ফোনের স্ক্রিনের ভিডিও, POST = ফোনে চাপ; ক্যামেরা আর শব্দ PHONE_VIEWS-এ), আর /live (আড্ডার মাঝে পরের কথা: একটা Claude চালু থাকে, উত্তর লেখা হতে হতেই সাইটে যায়)

import ctypes
import glob
import json
import os
import re
import secrets
import select
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import winreg
from collections import Counter, deque
from ctypes import wintypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from multiprocessing.connection import Client

import comtypes
from pycaw.constants import EDataFlow, ERole
from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume

PORT = 5599
HOST = f"127.0.0.1:{PORT}"
# শুধু এই সাইটগুলোর কথা শুনবে, অন্য কোনো ওয়েবসাইট পিসি ধরতে পারবে না
ALLOWED = {"https://mhdsajjad.github.io", "http://127.0.0.1:5547"}
RECORDER = r"D:\Conversation Record\_app\recorder.pyw"
SCREEN_APP = r"D:\Screen Recorder\_app\app.pyw"
SCREEN_PIPE = r"\\.\pipe\SajjadScreenRecorder"  # স্ক্রিন রেকর্ডার অ্যাপ এই দরজায় কথা শোনে
IP_SCRIPT = r"D:\IP-Changer\ip-change.ps1"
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


def run(program, *args):
    if not os.path.exists(program):
        raise OSError(f"{program} নেই")
    return subprocess.Popen([sys.executable, program, *args], cwd=os.path.dirname(program))


def audio(want, *muted):
    with recorder_lock:  # দ্রুত দুবার চাপলে যেন শুরু হয়েই থেমে না যায়
        if recording() != want:
            run(RECORDER, *muted)
            end = time.monotonic() + 20  # বড় রেকর্ড সেভ হতে একটু সময় লাগে
            while recording() != want and time.monotonic() < end:
                time.sleep(0.1)


def record_folder(program):
    return os.path.dirname(os.path.dirname(program))


def audio_seconds():
    if not recording():
        return None
    files = glob.glob(os.path.join(record_folder(RECORDER), "2*", "Record *- recording).mp3"))
    return max(0, time.time() - max(map(os.path.getctime, files), default=time.time()))


# অডিও চলার সময় মিউট: recorder.pyw এই ফাইলটা বারবার পড়ে। ওখানে পিসির শব্দের নাম spk
MUTE_FILE = os.path.join(os.path.dirname(RECORDER), "mute.txt")
SPOKEN = {"mic": "mic", "pc": "spk"}


def audio_muted():
    try:
        with open(MUTE_FILE) as f:
            words = f.read().split()
        return [k for k, v in SPOKEN.items() if v in words]
    except OSError:
        return []


# ----- স্ক্রিন রেকর্ডার অ্যাপ: জানালা লুকিয়ে চালু হয়, সব কাজ অ্যাপই করে -----
def screen(*job):
    with Client(SCREEN_PIPE) as c:  # অ্যাপ বন্ধ থাকলে এখানেই OSError
        c.send_bytes(json.dumps(job).encode())
        return json.loads(c.recv_bytes())


def screen_state():
    try:
        return screen("state")
    except (OSError, EOFError):
        return None


wake_lock = threading.Lock()


def wake():
    with wake_lock:
        app, end = None, time.monotonic() + 25
        while True:
            try:
                return screen("ping")
            except (OSError, EOFError):
                app = app or run(SCREEN_APP, "--hidden")
                if app.poll() is not None or time.monotonic() > end:  # পুরোনো কপি খোলা থাকলে নতুনটা সাথে সাথে বন্ধ হয়
                    raise OSError("স্ক্রিন রেকর্ডার সাড়া দেয়নি")
                time.sleep(0.2)


def mute(which, want):
    state = screen_state()
    if state and state[which]["muted"] != want:
        screen("mute", which)
    if recording():
        words = " ".join(SPOKEN[k] for k in SPOKEN if (want if k == which else k in audio_muted()))
        with open(MUTE_FILE + ".new", "w") as f:
            f.write(words)
        for _ in range(20):  # রেকর্ডার ঠিক তখনই পড়লে Windows বদলাতে দেয় না
            try:
                return os.replace(MUTE_FILE + ".new", MUTE_FILE)
            except PermissionError:
                time.sleep(0.02)
        raise OSError("মিউট করা গেল না")


def start_audio():
    state = screen_state() or {}
    audio(True, *(SPOKEN[k] for k in SPOKEN if state.get(k, {}).get("muted")))


def start_video():
    wake()
    screen("start")


# সাইট শুধু এই কাজগুলোই করাতে পারে
RECORD_JOBS = {
    "wake": wake,
    "start audio": start_audio, "stop audio": lambda: audio(False),
    "start video": start_video, "stop video": lambda: screen("stop"),
    **{job: lambda job=job: screen(job) for job in ("full", "area", "window", "camera")},
    **{f"{word} {k}": lambda k=k, want=want: mute(k, want) for word, want in (("mute", True), ("unmute", False)) for k in SPOKEN},
    "open audio": lambda: os.startfile(record_folder(RECORDER)),
    "open video": lambda: os.startfile(record_folder(SCREEN_APP)),
}


def record_state():
    return {"audio": {"seconds": audio_seconds(), "muted": audio_muted()}, "video": screen_state()}


# ----- IP বদল (1) বা আগেরটায় ফেরা (0): নেটওয়ার্ক বদলাতে admin লাগে, তাই Windows প্রতিবার Yes চায় -----
shell32 = ctypes.WinDLL("shell32", use_last_error=True)
ip_lock = threading.Lock()
ip_state = "idle"  # idle | busy | new | same | failed


class ShellInfo(ctypes.Structure):
    _fields_ = [("cbSize", wintypes.DWORD), ("fMask", wintypes.ULONG), ("hwnd", wintypes.HWND),
                ("lpVerb", wintypes.LPCWSTR), ("lpFile", wintypes.LPCWSTR), ("lpParameters", wintypes.LPCWSTR),
                ("lpDirectory", wintypes.LPCWSTR), ("nShow", ctypes.c_int), ("hInstApp", wintypes.HINSTANCE),
                ("lpIDList", ctypes.c_void_p), ("lpClass", wintypes.LPCWSTR), ("hkeyClass", wintypes.HKEY),
                ("dwHotKey", wintypes.DWORD), ("hIcon", wintypes.HANDLE), ("hProcess", wintypes.HANDLE)]


def run_ip_script(restore, verb="runas"):
    if not os.path.exists(IP_SCRIPT):
        raise OSError("ip-change.ps1 নেই")
    ctypes.windll.user32.GetForegroundWindow.restype = wintypes.HWND
    info = ShellInfo(
        cbSize=ctypes.sizeof(ShellInfo), fMask=0x40 | 0x400,  # প্রসেসটা ফেরত চাই, ভুল হলে জানালা না
        hwnd=ctypes.windll.user32.GetForegroundWindow(),  # Yes/No জানালাটা যেন সামনে আসে
        lpVerb=verb, lpFile="powershell.exe", nShow=0,
        lpParameters=f'-NoProfile -ExecutionPolicy Bypass -File "{IP_SCRIPT}"' + (" -Restore" if restore else ""))
    if not shell32.ShellExecuteExW(ctypes.byref(info)):  # No চাপলে এখানে
        raise ctypes.WinError(ctypes.get_last_error())
    return wintypes.HANDLE(info.hProcess)


def public_ip():
    for _ in range(5):  # নেট ফিরতে কয়েক সেকেন্ড লাগে
        try:
            with urllib.request.urlopen("https://api.ipify.org", timeout=5) as res:
                return res.read().decode()
        except OSError:
            time.sleep(2)
    return None


def finish_ip(process, before):
    global ip_state
    code = wintypes.DWORD(1)
    if kernel32.WaitForSingleObject(process, 120_000) == 0:
        kernel32.GetExitCodeProcess(process, ctypes.byref(code))
    kernel32.CloseHandle(process)
    after = None if code.value else public_ip()
    ip_state = "failed" if not after else "same" if after == before else "new"


def ip(new=None):
    global ip_state
    if new is None:
        return ip_state
    with ip_lock:
        if ip_state == "busy":
            return ip_state
        ip_state = "busy"
    try:
        before = public_ip()
        process = run_ip_script(restore=new < 0.5)
    except BaseException:
        ip_state = "failed"
        raise
    threading.Thread(target=finish_ip, args=(process, before), daemon=True).start()
    return ip_state


# ----- Claude দিয়ে লেখা ঠিক করা: পিসির Claude, নিজের সাবস্ক্রিপশনে (API key লাগে না) -----
def find_claude():
    # PATH-এ না থাকলে Claude ডেস্কটপ অ্যাপের ভেতরেরটা (নতুন ভার্সন আগে)
    pattern = os.path.join(os.environ["LOCALAPPDATA"], "Claude-Data", "*", "claude-code", "*", "*", "claude.exe")
    found = shutil.which("claude") or max(glob.glob(pattern), key=os.path.getmtime, default=None)
    if not found:
        raise OSError("claude.exe নেই")
    return found


def claude_env():
    # ANTHROPIC_API_KEY থাকলে আলাদা টাকা কাটত, তাই বাদ
    return {k: v for k, v in os.environ.items() if not k.startswith(("CLAUDE", "ANTHROPIC"))}


def rewrite(text, system):
    done = subprocess.run(
        [find_claude(), "-p", "--model", "sonnet", "--effort", "medium", "--tools", "", "--system-prompt", system,
         "--no-session-persistence", "--setting-sources", ""],
        input=text, capture_output=True, encoding="utf-8", timeout=90, env=claude_env(),
        cwd=tempfile.gettempdir(), creationflags=subprocess.CREATE_NO_WINDOW)
    if done.returncode or not done.stdout.strip():
        raise OSError("Claude উত্তর দেয়নি")
    return done.stdout.strip()


# ----- আড্ডার সহকারী: Claude চালু রেখে কথা বলা, কারণ প্রতিবার নতুন করে চালালে ১০ সেকেন্ড লাগে -----
LIVE_MODELS = {"haiku", "sonnet"}
LIVE_TURNS = 12  # এতবার উত্তরের পর নতুন Claude, না হলে পুরোনো কথা জমে ধীর হয় আর লিমিট খায়
LIVE_PER_MINUTE = 15  # সাবস্ক্রিপশনের লিমিট বাঁচাতে
LIVE_IDLE = 300  # এত সেকেন্ড কেউ না ডাকলে Claude বন্ধ


class Talker:
    """একটা চালু claude.exe। ask() প্রশ্ন দেয় আর উত্তর টুকরো টুকরো ফেরত দেয়।"""

    def __init__(self, model, system):
        self.key, self.turns, self.lock = (model, system), 0, threading.Lock()
        self.process = subprocess.Popen(
            [find_claude(), "-p", "--model", model, "--effort", "low", "--tools", "", "--system-prompt", system,
             "--setting-sources", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
             "--input-format", "stream-json", "--output-format", "stream-json", "--include-partial-messages", "--verbose"],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, encoding="utf-8",
            env={**claude_env(), "MAX_THINKING_TOKENS": "0"}, cwd=tempfile.gettempdir(),
            creationflags=subprocess.CREATE_NO_WINDOW)

    def ask(self, text):
        with self.lock:
            alarm = threading.Timer(25, self.process.kill)  # আটকে গেলে মেরে ফেলি, তাহলে নিচের লুপ শেষ হয়
            alarm.start()
            try:
                self.process.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": text}}) + "\n")
                self.process.stdin.flush()
                yield from read_answer(self.process.stdout)
                self.turns += 1
            finally:
                alarm.cancel()

    def warm(self):  # প্রথম উত্তরটাই ধীর, তাই আগেই একটা ছোট প্রশ্ন করিয়ে রাখি
        try:
            for _ in self.ask("Not started yet. Reply only: ok"):
                pass
        except OSError:
            self.process.kill()


def read_answer(lines):
    for line in lines:
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if event.get("type") == "result":
            if event.get("is_error"):  # লিমিট শেষ, লগইন নেই ইত্যাদি
                raise OSError("Claude উত্তর দেয়নি")
            return
        delta = event.get("event", {}).get("delta", {}) if event.get("type") == "stream_event" else {}
        if delta.get("type") == "text_delta":
            yield delta["text"]
    raise OSError("Claude বন্ধ হয়ে গেছে")


class Live:
    """now = যার সাথে কথা চলছে; spare = গরম করে রাখা আরেকটা, যাতে নতুন মানুষ এলে অপেক্ষা না লাগে।"""

    def __init__(self):
        self.now = self.spare = self.chat = self.idle = None
        self.times, self.busy, self.lock = [], threading.Lock(), threading.Lock()

    def allow(self, clock):  # এক মিনিটে LIVE_PER_MINUTE-এর বেশি না
        self.times = [t for t in self.times if clock - t < 60]
        if len(self.times) >= LIVE_PER_MINUTE:
            return False
        self.times.append(clock)
        return True

    def ready(self, model, system):  # একটা গরম Claude হাতে রাখি
        with self.lock:
            if self.idle:
                self.idle.cancel()
            self.idle = threading.Timer(LIVE_IDLE, self.stop)
            self.idle.daemon = True
            self.idle.start()
            if self.spare and (self.spare.key != (model, system) or self.spare.process.poll() is not None):
                self.spare.process.kill()
                self.spare = None
            if not self.spare:
                self.spare = Talker(model, system)
                threading.Thread(target=self.spare.warm, daemon=True).start()

    def ask(self, chat, model, system, text):
        now = self.now
        if (not now or chat != self.chat or now.key != (model, system) or now.turns >= LIVE_TURNS
                or now.process.poll() is not None):
            self.ready(model, system)
            with self.lock:
                if now:
                    now.process.kill()
                now = self.spare
                self.now, self.spare, self.chat = now, None, chat
        try:
            yield from now.ask(text)
        except BaseException:  # মাঝপথে ছিঁড়ে গেলে এই Claude আর বিশ্বাস করা যায় না
            self.stop()
            raise
        self.ready(model, system)

    def stop(self):
        with self.lock:
            for talker in filter(None, (self.now, self.spare)):
                talker.process.kill()
            self.now = self.spare = self.chat = None


live = Live()


# ----- ফোন: scrcpy-র ছোট প্রোগ্রামটা ফোনে চালিয়ে স্ক্রিনের ভিডিও (H.264) আনা, আর মাউসের চাপ ফোনে পাঠানো -----
# ভিডিও আর চাপের বাইট-বিন্যাস ভার্সনভেদে বদলায়, তাই ঠিক এই ভার্সনটাই লাগে
SCRCPY = "3.3.4"
SCRCPY_DIR = os.path.expanduser(rf"~\scrcpy\scrcpy-win64-v{SCRCPY}")
CAMERA = ("audio=false", "control=false", "video_source=camera", "max_size=1280", "camera_fps=30")
PHONE_VIEWS = {  # সাইট শুধু এগুলোই চাইতে পারে
    "/phone": ("audio=false", "max_size=1280", "max_fps=60"),
    "/phone/back": (*CAMERA, "camera_facing=back"),
    "/phone/front": (*CAMERA, "camera_facing=front"),
    "/phone/sound": ("video=false", "control=false", "audio_codec=raw"),  # 48000 Hz, স্টেরিও, ১৬ বিট
}
PHONE_KEYS = {"back": 4, "home": 3, "recent": 187, "power": 26, "volup": 24, "voldown": 25,  # Android-এর বোতামের নম্বর
              "Enter": 66, "Backspace": 67, "Delete": 112,
              "ArrowUp": 19, "ArrowDown": 20, "ArrowLeft": 21, "ArrowRight": 22}
PHONE_JOBS = {"notifications": 5, "rotate": 11}  # scrcpy-র কাজের নম্বর
# Camo অ্যাপ চোখের আড়ালে গেলে ক্যামেরা হারায়; আলাদা অদৃশ্য পর্দায় চালালে ফোনের আসল পর্দা খালি থাকে
CAMO = ("audio=false", "new_display=1080x1920/420", "vd_system_decorations=false", "max_size=320", "max_fps=1")
CAMO_APP = b"com.reincubate.camo"
APPS_JAR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "phone-apps.jar")  # ফোনে চলে; কোড phone-apps.java-তে
phone_known = set()  # ফোনে সত্যিই আছে এমন অ্যাপ; সাইট শুধু এগুলোই খুলতে পারে
phone_lock = threading.Lock()
phones = []  # চালু সংযোগগুলোর চাপ পাঠানোর দরজা, নতুনটা শেষে
phone_sent = deque(maxlen=50)  # পিসি থেকে ফোনের clipboard-এ পাঠানো লেখা; ফোন এগুলো ফেরত পাঠায়


class PhoneOff(OSError):
    """ফোন তৈরি নেই; লেখাটা কারণ: none, unauthorized, offline"""


def adb(*args, binary=False):
    text = {} if binary else {"encoding": "utf-8", "errors": "replace"}  # ছবি আনলে কাঁচা বাইট লাগে
    done = subprocess.run([os.path.join(SCRCPY_DIR, "adb.exe"), *args], stdin=subprocess.DEVNULL, capture_output=True,
                          timeout=20, creationflags=subprocess.CREATE_NO_WINDOW, **text)
    if done.returncode:
        raise OSError(done.stderr)
    return done.stdout


def pick_phone(listing):  # "adb devices"-এর লেখা থেকে প্রথম তৈরি ফোন
    found = [line.split("\t") for line in listing.splitlines() if "\t" in line]
    for serial, state in found:
        if state == "device":
            return serial
    raise PhoneOff(found[0][1] if found else "none")


def phone_connect(port, server):  # ফোনের প্রোগ্রাম তৈরি হলে একটা বাইট পাঠায়, ততক্ষণ চেষ্টা
    end = time.monotonic() + 10
    while server.poll() is None and time.monotonic() < end:
        video = socket.create_connection(("127.0.0.1", port), 5)
        try:
            if video.recv(1):
                return video
        except OSError:
            pass
        video.close()
        time.sleep(0.1)
    raise OSError("ফোনে scrcpy চালু হলো না")


def set_clipboard(text):
    """লেখাটা Windows-এর clipboard-এ রাখে।"""
    # নিজের আলাদা DLL, যাতে অন্য কোডের argtypes না বদলায়; ৬৪ বিটে ধরন না বললে ঠিকানা কেটে যায়
    user, kernel = ctypes.WinDLL("user32"), ctypes.WinDLL("kernel32")
    for call, result, takes in (
            (kernel.GlobalAlloc, wintypes.HGLOBAL, (wintypes.UINT, ctypes.c_size_t)),
            (kernel.GlobalLock, ctypes.c_void_p, (wintypes.HGLOBAL,)),
            (kernel.GlobalUnlock, wintypes.BOOL, (wintypes.HGLOBAL,)),
            (kernel.GlobalFree, wintypes.HGLOBAL, (wintypes.HGLOBAL,)),
            (user.OpenClipboard, wintypes.BOOL, (wintypes.HWND,)),
            (user.EmptyClipboard, wintypes.BOOL, ()),
            (user.SetClipboardData, wintypes.HANDLE, (wintypes.UINT, wintypes.HANDLE)),
            (user.CloseClipboard, wintypes.BOOL, ())):
        call.restype, call.argtypes = result, takes
    data = (text + "\0").encode("utf-16-le", "replace")
    memory = kernel.GlobalAlloc(0x0002, len(data))  # GMEM_MOVEABLE
    if not memory:
        return
    given = False  # clipboard একবার নিয়ে নিলে মেমোরিটা আর আমাদের না
    try:
        place = kernel.GlobalLock(memory)
        if not place:
            return
        ctypes.memmove(place, data, len(data))
        kernel.GlobalUnlock(memory)
        for _ in range(10):  # অন্য প্রোগ্রাম ধরে রাখলে একটু অপেক্ষা
            if user.OpenClipboard(None):
                break
            time.sleep(0.05)
        else:
            return
        try:
            user.EmptyClipboard()
            given = bool(user.SetClipboardData(13, memory))  # CF_UNICODETEXT
        finally:
            user.CloseClipboard()
    finally:
        if not given:
            kernel.GlobalFree(memory)


def read_exact(link, size):
    data = bytearray()
    while len(data) < size:
        try:
            piece = link.recv(size - len(data))
        except TimeoutError:  # ফোন অনেকক্ষণ চুপ থাকতেই পারে
            continue
        if not piece:
            raise OSError("সংযোগ বন্ধ")
        data += piece
    return bytes(data)


def device_messages(link):
    """ফোন থেকে আসা খবর পড়ে; কপি করা লেখা পিসির clipboard-এ যায়।"""
    try:
        while True:
            kind = read_exact(link, 1)[0]
            if kind == 0:  # clipboard
                size = int.from_bytes(read_exact(link, 4), "big")
                if size > 1_000_000:
                    return
                text = read_exact(link, size).decode("utf-8", "replace")
                if text in phone_sent:  # আমাদেরই লেখা; রাখলে টাইপ করলেই পিসির কপি মুছে যেত
                    phone_sent.remove(text)
                else:
                    set_clipboard(text)
            elif kind == 1:  # ack
                read_exact(link, 8)
            elif kind == 2:  # uhid, আমাদের লাগে না
                read_exact(link, 2)
                read_exact(link, int.from_bytes(read_exact(link, 2), "big"))
            else:  # অচেনা হলে পরের বাইটের মানে জানা যায় না
                return
    except OSError:
        pass


def pictures_folder():  # Pictures অন্য ড্রাইভে সরানো থাকতে পারে, তাই registry থেকে
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
                        r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") as key:
        return os.path.expandvars(winreg.QueryValueEx(key, "My Pictures")[0])


def phone_shot():
    """ফোনের পুরো মাপের স্ক্রিনশট; Screenshots ফোল্ডারে সেভ করে বাইট ফেরত দেয়।"""
    png = adb("-s", pick_phone(adb("devices")), "exec-out", "screencap", "-p", binary=True)
    if image_type(png) != "png":
        raise OSError("স্ক্রিনশট আসেনি")
    folder = os.path.join(pictures_folder(), "Screenshots")
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, time.strftime("Phone %Y-%m-%d %H%M%S.png")), "wb") as file:
        file.write(png)
    return png


def image_type(data):  # নাম বা হেডার না, ফাইলের শুরুর বাইট দেখে চিনি
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"


def phone_photo(data, kind):
    """ছবিটা ফোনের Pictures/Adda-তে রাখে আর Gallery-কে জানায়।"""
    serial = pick_phone(adb("devices"))
    # নামটা নিজেরা বানাই, বাইরের কিছু ফোনের shell-এ যায় না
    target = f"/sdcard/Pictures/Adda/adda-{time.strftime('%Y%m%d-%H%M%S')}-{secrets.token_hex(2)}.{kind}"
    handle, temp = tempfile.mkstemp(suffix="." + kind)
    try:
        with os.fdopen(handle, "wb") as file:
            file.write(data)
        adb("-s", serial, "push", temp, target)
        adb("-s", serial, "shell", "content", "call", "--uri", "content://media", "--method", "scan_file", "--arg", target)
    finally:
        os.remove(temp)


def launch_counts(listing):  # "dumpsys usagestats": দিন, সপ্তাহ, মাস, বছর একসাথে যোগ, তাই ইদানীংকার অ্যাপ এগিয়ে থাকে
    counts = Counter()
    for app, times in re.findall(r"package=(\S+) .*appLaunchCount=(\d+)", listing):
        counts[app] += int(times)
    return counts


def phone_apps():
    """ফোনের খোলার মতো অ্যাপ: id, name, icon (PNG, base64); বেশি ব্যবহারেরগুলো আগে। কোথাও সেভ হয় না।"""
    serial = pick_phone(adb("devices"))
    jar = f"/data/local/tmp/adda-{secrets.token_hex(4)}.jar"
    try:
        adb("-s", serial, "push", APPS_JAR, jar)
        apps = json.loads(adb("-s", serial, "exec-out", f"CLASSPATH={jar} app_process / PhoneApps 2>/dev/null"))
    finally:
        adb("-s", serial, "shell", "rm", "-f", jar)
    counts = launch_counts(adb("-s", serial, "shell", "dumpsys", "usagestats"))
    phone_known.clear()
    phone_known.update(app["id"] for app in apps)
    return {"apps": sorted(apps, key=lambda app: (-counts[app["id"]], app["name"].casefold()))}


def phone_stream(site, options, app=None):
    """ফোনের ভিডিও বা শব্দ টুকরো টুকরো দেয়; close() করলে ফোনের প্রোগ্রামও বন্ধ হয়।"""
    server = media = control = None
    try:
        with phone_lock:
            serial = pick_phone(adb("devices"))
            name = f"{secrets.randbelow(2**31):08x}"  # আলাদা নাম, তাই scrcpy-র জানালা খোলা থাকলেও ঝামেলা নেই
            jar = f"/data/local/tmp/adda-{name}.jar"  # চালু হয়ে ফোনের প্রোগ্রাম নিজেই এটা মোছে
            adb("-s", serial, "push", os.path.join(SCRCPY_DIR, "scrcpy-server"), jar)
            port = int(adb("-s", serial, "forward", "tcp:0", f"localabstract:scrcpy_{name}"))
            try:
                server = subprocess.Popen(
                    [os.path.join(SCRCPY_DIR, "adb.exe"), "-s", serial, "shell", f"CLASSPATH={jar}", "app_process", "/",
                     "com.genymobile.scrcpy.Server", SCRCPY, f"scid={name}", "tunnel_forward=true", *options,
                     "send_device_meta=false", "send_codec_meta=false",
                     # ফোনে কপি করলে পিসিতে আসে; শুধু যে সংযোগে চাপ যায় সেটাতে
                     f"clipboard_autosync={'false' if app or 'control=false' in options else 'true'}"],
                    stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                    creationflags=subprocess.CREATE_NO_WINDOW)
                media = phone_connect(port, server)
                if "control=false" not in options:
                    control = socket.create_connection(("127.0.0.1", port), 5)
            finally:
                adb("-s", serial, "forward", "--remove", f"tcp:{port}")
        if control and app:  # অ্যাপটা নতুন পর্দায় চালু করো; phones-এ রাখি না, না হলে মাউসের চাপ এখানে আসত
            control.sendall(start_app(app))
        elif control:
            control.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
            phones.append(control)
            threading.Thread(target=device_messages, args=(control,), daemon=True).start()
        media.settimeout(15)  # প্রথম ছবি আসতে
        while piece := media.recv(65536):
            yield piece
            # স্ক্রিন স্থির থাকলে অনেকক্ষণ কিছু আসে না, তাই সাইট চলে গেল কি না সেটাও দেখি
            if site in select.select([media, site], [], [])[0]:
                return
    finally:
        if control in phones:
            phones.remove(control)
        for s in (media, control):
            if s:
                s.close()
        if server:
            try:
                server.wait(2)  # দরজা বন্ধ হলে ফোনের প্রোগ্রাম নিজেই থামে
            except subprocess.TimeoutExpired:
                server.kill()


class Camo:
    """Camo-র অদৃশ্য পর্দাটা helper ধরে রাখে, তাই সাইট বন্ধ করলেও চলতে থাকে।"""

    def __init__(self):
        self.lock = threading.Lock()  # দুবার চাপলেও একটাই
        self.thread = self.door = None  # door বন্ধ করলেই ভিডিওর লুপ থামে

    @property
    def on(self):
        return bool(self.thread and self.thread.is_alive() and self.door.fileno() >= 0)

    def start(self):
        with self.lock:
            if self.thread and self.thread.is_alive():
                if self.on:
                    return
                raise OSError("আগেরটা এখনও থামছে")
            serial = pick_phone(adb("devices"))
            try:
                adb("-s", serial, "shell", "pm", "path", CAMO_APP.decode())
            except OSError:
                raise PhoneOff("nocamo")
            site, self.door = socket.socketpair()
            ready, outcome = threading.Event(), []
            self.thread = threading.Thread(target=self.run, args=(site, self.door, ready, outcome), daemon=True)
            self.thread.start()
            ready.wait(15)  # প্রথম ছবি না আসা পর্যন্ত "চালু" বলি না
            if outcome[:1] != [True]:
                self.halt()
                raise outcome[0] if outcome else OSError("Camo চালু হলো না")

    def run(self, site, door, ready, outcome):
        stream = phone_stream(site, CAMO, CAMO_APP)
        try:
            for _ in stream:  # ভিডিওটা লাগে না, শুধু ফেলে দিই
                if not outcome:
                    outcome.append(True)
                    ready.set()
        except (OSError, ValueError, subprocess.SubprocessError) as why:  # তার খোলা ইত্যাদি
            outcome.append(why)
        finally:
            stream.close()
            site.close()
            door.close()
            ready.set()

    def halt(self):
        if self.thread:
            self.door.close()
            self.thread.join(5)

    def stop(self):
        with self.lock:
            self.halt()


camo = Camo()


def start_app(app):
    return bytes([16, len(app)]) + app


def phone_message(kind, *args):
    """সাইটের একটা কাজ → scrcpy যে বাইট বোঝে। অচেনা কিছু হলে ValueError, KeyError, TypeError, AttributeError বা struct.error"""
    if kind == "key":
        code = PHONE_KEYS[args[0]]
        return b"".join(struct.pack(">BBIII", 0, action, code, 0, 0) for action in (0, 1))  # চাপা, ছাড়া
    if kind == "display":  # ফোনের পর্দা নেভানো বা জ্বালানো; পিসিতে ছবি আসতেই থাকে
        return struct.pack(">B?", 10, args[0])
    if kind in ("copy", "cut"):  # ফোনকে কপি/কাট চাপতে বলা; লেখাটা device_messages-এ আসে
        return struct.pack(">BB", 8, 1 if kind == "copy" else 2)
    if kind == "selectall":  # Ctrl+A
        return b"".join(struct.pack(">BBIII", 0, action, 29, 0, 0x3000) for action in (0, 1))
    if kind in ("text", "paste"):
        text = args[0].encode()
        if len(text) > 262_000:  # এর বেশি scrcpy নেয় না, সংযোগই ভেঙে যায়
            raise ValueError("লেখা বেশি লম্বা")
        if kind == "text" and len(text) <= 300 and args[0].isascii() and args[0].isprintable():
            return struct.pack(">BI", 1, len(text)) + text
        phone_sent.append(args[0])
        return struct.pack(">BqBI", 9, 0, 1, len(text)) + text  # বাংলা টাইপ করানো যায় না, তাই ফোনে কপি করে পেস্ট
    if kind in PHONE_JOBS:
        return bytes([PHONE_JOBS[kind]])
    if kind == "app":
        if args[0] not in phone_known:
            raise ValueError("অচেনা অ্যাপ")
        return start_app(args[0].encode())
    x, y, w, h, *turn = args
    if kind == "scroll":
        return struct.pack(">BiiHHhhI", 3, x, y, w, h, 0, int(max(-1, min(1, turn[0] / 16)) * 0x7FFF), 0)
    action = {"down": 0, "up": 1, "move": 2}[kind]
    return struct.pack(">BBqiiHHHII", 2, action, -2, x, y, w, h, 0 if kind == "up" else 0xFFFF, 0, 0)  # -2 = আঙুল


DEVICES = {"/volume": volume, "/brightness": brightness, "/ip": ip}


class Handler(BaseHTTPRequestHandler):
    timeout = 5

    def reply(self, code, data=None):
        self.send_response(code)
        if self.headers.get("Origin") in ALLOWED:
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Access-Control-Allow-Private-Network", "true")
        picture = isinstance(data, bytes)
        self.send_header("Content-Type", "image/png" if picture else "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if data is not None:
            self.wfile.write(data if picture else json.dumps(data).encode())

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
        self.reply(204 if self.allowed("/rewrite", "/record", "/live", "/phone/shot", "/phone/apps", "/phone/photo", "/phone/camo", *PHONE_VIEWS) else 403)

    def do_GET(self):
        if not self.allowed("/record", "/phone/shot", "/phone/apps", "/phone/camo", *PHONE_VIEWS):
            return self.reply(403)
        if self.path == "/phone/camo":  # সাইট বারবার জিজ্ঞেস করে, তাই adb ডাকি না
            return self.reply(200, {"camo": camo.on})
        if self.path == "/phone/shot":
            return self.phone_job(phone_shot)
        if self.path == "/phone/apps":
            return self.phone_job(phone_apps)
        if self.path in PHONE_VIEWS:
            return self.phone_view()
        if self.path == "/record":
            return self.reply(200, {"record": record_state()})
        self.answer()

    def do_POST(self):
        if not self.allowed("/rewrite", "/record", "/live", "/phone", "/phone/photo", "/phone/camo"):
            return self.reply(403)
        if self.path == "/phone/camo":
            return self.do_camo()
        if self.path == "/phone/photo":
            return self.do_photo()
        if self.path == "/phone":
            return self.do_phone()
        if self.path == "/record":
            return self.do_record()
        if self.path == "/rewrite":
            return self.do_rewrite()
        if self.path == "/live":
            return self.do_live()
        try:
            new = float(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 32)))
        except ValueError:
            return self.reply(400)
        if not 0 <= new <= 1:  # nan-ও এখানে আটকায়
            return self.reply(400)
        self.answer(new)

    def do_record(self):
        try:
            job = RECORD_JOBS[self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 32)).decode()]
        except (ValueError, KeyError):
            return self.reply(400)
        try:
            job()
        except (OSError, EOFError):  # অ্যাপ নেই বা মাঝপথে বন্ধ হয়েছে
            return self.reply(503)
        self.reply(200, {"record": record_state()})

    def phone_view(self):
        media = phone_stream(self.connection, PHONE_VIEWS[self.path])
        try:
            first = next(media, None)
        except PhoneOff as why:
            return self.reply(503, {"phone": str(why)})
        except (OSError, ValueError, subprocess.SubprocessError):
            first = None
        if not first:
            return self.reply(503, {"phone": "failed"})
        try:
            self.reply(200)
            self.wfile.write(first)
            for piece in media:
                self.wfile.write(piece)
        except OSError:  # সাইট বন্ধ বা ফোনের তার খোলা
            pass
        finally:
            media.close()

    def phone_job(self, job):  # ফোনের এককালীন কাজ; ভুল হলে phone_view-এর মতো একই উত্তর
        try:
            result = job()
        except PhoneOff as why:
            return self.reply(503, {"phone": str(why)})
        except (OSError, ValueError, subprocess.SubprocessError):
            return self.reply(503, {"phone": "failed"})
        try:
            self.reply(200, {} if result is None else result)
        except OSError:  # সাইট চলে গেছে
            pass

    def do_camo(self):
        try:
            want = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 8)))
        except (ValueError, OSError):
            return self.reply(400)
        if not isinstance(want, bool):
            return self.reply(400)

        def job():
            camo.start() if want else camo.stop()
            return {"camo": camo.on}
        self.phone_job(job)

    def do_photo(self):
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 30 * 1024 * 1024:
                return self.reply(400)
            data = self.rfile.read(size)
        except (ValueError, OSError):
            return self.reply(400)
        kind = image_type(data)
        if len(data) != size or not kind:
            return self.reply(400)
        self.phone_job(lambda: phone_photo(data, kind))

    def do_phone(self):
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 1_000_000:  # লম্বা পেস্টও যেন যায়
                return self.reply(400)
            message = b"".join(phone_message(*event) for event in json.loads(self.rfile.read(size)))
        except (ValueError, KeyError, TypeError, IndexError, AttributeError, struct.error):
            return self.reply(400)
        try:
            phones[-1].sendall(message)
        except (OSError, IndexError):  # ফোন জোড়া নেই
            return self.reply(503)
        self.reply(200, {})

    def do_live(self):
        """text = এখন পর্যন্ত আড্ডা; খালি হলে শুধু Claude গরম করে রাখে; stop হলে বন্ধ। কিছুই ডিস্কে লেখা হয় না।"""
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 40_000:
                return self.reply(400)
            body = json.loads(self.rfile.read(size))
            if body.get("stop"):
                live.stop()
                return self.reply(200, {})
            chat, model, system, text = (str(body[k]) for k in ("chat", "model", "system", "text"))
            if model not in LIVE_MODELS:
                return self.reply(400)
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.reply(400)
        if text and not live.busy.acquire(blocking=False):  # একসাথে একটাই প্রশ্ন
            return self.reply(429)
        answer = None
        try:
            if not text:
                live.ready(model, system)
                return self.reply(200, {})
            if not live.allow(time.monotonic()):
                return self.reply(429)
            answer = live.ask(chat, model, system, text)
            first = next(answer, "")
        except OSError:  # Claude নেই, লগইন নেই বা লিমিট শেষ
            return self.reply(503)
        else:
            self.stream(first, answer)
        finally:
            if answer:
                answer.close()
            if text:
                live.busy.release()

    def stream(self, first, rest):
        self.reply(200)
        try:
            self.wfile.write(first.encode())
            for piece in rest:
                self.wfile.write(piece.encode())
        except OSError:  # সাইট বন্ধ, বা Claude মাঝপথে থামল: যেটুকু গেছে সেটুকুই
            pass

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
