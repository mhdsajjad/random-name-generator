# পিসির সাহায্যকারী: ওয়েবসাইট নিজে Windows-এর ভলিউম, মনিটরের উজ্জ্বলতা বা রেকর্ডার ধরতে পারে না,
# তাই এই ছোট প্রোগ্রাম পিসিতে চুপচাপ চলে আর সাইটের কথা শুনে কাজটা করে।
# চালু: ডাবল ক্লিক (কোনো জানালা খোলে না)। লাগে: pip install pycaw
# ঠিকানা: /volume, /brightness, /ip (GET = এখন কত, 0 থেকে 1; POST = নতুন মান),
# /record (GET = অবস্থা, POST = RECORD_JOBS-এর একটা কাজ), /rewrite (Claude দিয়ে লেখা ঠিক করা),
# আর /live (আড্ডার মাঝে পরের কথা: একটা Claude চালু থাকে, উত্তর লেখা হতে হতেই সাইটে যায়)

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
import urllib.request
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

DEVICES = {"/volume": volume, "/brightness": brightness, "/ip": ip}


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
        self.reply(204 if self.allowed("/rewrite", "/record", "/live") else 403)

    def do_GET(self):
        if not self.allowed("/record"):
            return self.reply(403)
        if self.path == "/record":
            return self.reply(200, {"record": record_state()})
        self.answer()

    def do_POST(self):
        if not self.allowed("/rewrite", "/record", "/live"):
            return self.reply(403)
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
