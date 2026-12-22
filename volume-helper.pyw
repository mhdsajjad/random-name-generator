# ভলিউম সাহায্যকারী: ওয়েবসাইট নিজে Windows-এর ভলিউম বদলাতে পারে না,
# তাই এই ছোট প্রোগ্রাম পিসিতে চুপচাপ চলে আর সাইটের কথা শুনে ভলিউম বদলায়।
# চালু: ডাবল ক্লিক (কোনো জানালা খোলে না)। লাগে: pip install pycaw
# GET /volume = এখন কত, POST /volume (0 থেকে 1) = নতুন ভলিউম

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import comtypes
from pycaw.constants import EDataFlow, ERole
from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume

PORT = 5599
HOST = f"127.0.0.1:{PORT}"
# শুধু এই সাইটগুলোর কথা শুনবে, অন্য কোনো ওয়েবসাইট ভলিউম ধরতে পারবে না
ALLOWED = {"https://mhdsajjad.github.io", "http://127.0.0.1:5547"}


def volume(new=None):
    # প্রতিবার নতুন করে খুঁজি, যাতে হেডফোন বদলালেও চলে। GetSpeakers() এর চেয়ে ৩০ গুণ ধীর
    speaker = AudioUtilities.GetDeviceEnumerator().GetDefaultAudioEndpoint(
        EDataFlow.eRender.value, ERole.eMultimedia.value)
    vol = speaker.Activate(IAudioEndpointVolume._iid_, comtypes.CLSCTX_ALL, None).QueryInterface(IAudioEndpointVolume)
    if new is not None:
        vol.SetMasterVolumeLevelScalar(new, None)
        vol.SetMute(0, None)  # ভলিউম নাড়লে মিউট খুলে যায়
    return vol.GetMasterVolumeLevelScalar()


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

    def allowed(self):
        return (self.path == "/volume" and self.headers.get("Host") == HOST
                and self.headers.get("Origin") in ALLOWED)

    def answer(self, new=None):
        comtypes.CoInitialize()  # প্রতিটা অনুরোধ আলাদা thread-এ চলে
        try:
            self.reply(200, {"volume": volume(new)})
        finally:
            comtypes.CoUninitialize()

    def do_OPTIONS(self):
        self.reply(204 if self.allowed() else 403)

    def do_GET(self):
        self.answer() if self.allowed() else self.reply(403)

    def do_POST(self):
        if not self.allowed():
            return self.reply(403)
        try:
            new = float(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 32)))
        except ValueError:
            return self.reply(400)
        if not 0 <= new <= 1:  # nan-ও এখানে আটকায়
            return self.reply(400)
        self.answer(new)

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
