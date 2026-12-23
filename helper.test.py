# চালাও: python helper.test.py — /live-এর হিসাব, আসল Claude না চালিয়ে
import json
import socket
import threading
from importlib.machinery import SourceFileLoader
from importlib.util import module_from_spec, spec_from_loader
from pathlib import Path

loader = SourceFileLoader("helper", str(Path(__file__).with_name("volume-helper.pyw")))
helper = module_from_spec(spec_from_loader("helper", loader))
loader.exec_module(helper)


def delta(text):
    return json.dumps({"type": "stream_event", "event": {"delta": {"type": "text_delta", "text": text}}})


def fails(lines):
    try:
        list(helper.read_answer(lines))
    except OSError:
        return True


# উত্তর পড়া: শুধু লেখার টুকরো; result এলে শেষ; ভুল বা মাঝপথে বন্ধ হলে OSError
done, bad = json.dumps({"type": "result", "is_error": False}), json.dumps({"type": "result", "is_error": True})
assert list(helper.read_answer(['{"type":"system"}', "ভাঙা লাইন", delta("এ"), delta("ক"), done, delta("বাড়তি")])) == ["এ", "ক"]
assert fails([delta("এ")]) and fails([bad])

# এক মিনিটে সীমার বেশি না, মিনিট পার হলে আবার যায়
live = helper.Live()
assert all(live.allow(100 + i) for i in range(helper.LIVE_PER_MINUTE))
assert not live.allow(120)
assert live.allow(100 + 60)


# কোন Claude কথা বলবে: একই মানুষে একটাই, নতুন মানুষে বা LIVE_TURNS-এর পর নতুন
class Fake:
    made = []

    def __init__(self, model, system):
        self.key, self.turns, self.process, self.dead = (model, system), 0, self, None
        Fake.made.append(self)

    def ask(self, text):
        self.turns += 1
        if text == "ভাঙো":
            raise OSError
        yield str(Fake.made.index(self))

    warm = lambda self: None
    poll = lambda self: self.dead

    def kill(self):
        self.dead = 1


helper.Talker = Fake
who = lambda chat, model="haiku", text="কথা": "".join(live.ask(chat, model, "s", text))
assert [who("ক"), who("ক"), who("খ"), who("খ")] == ["0", "0", "1", "1"]
assert Fake.made[0].dead and not Fake.made[1].dead
for _ in range(helper.LIVE_TURNS - 2):
    assert who("খ") == "1"
assert who("খ") == "2"
assert who("খ", "sonnet") == "4" and Fake.made[3].dead  # মডেল বদলালে গরম haiku-টা কাজে লাগে না
try:
    who("খ", "sonnet", "ভাঙো")
except OSError:
    pass
assert all(f.dead for f in Fake.made)  # ভুল হলে সব বন্ধ, পরেরবার নতুন
live.stop()
live.idle.cancel()

# ফোন: চাপের বাইট scrcpy 3.3.4-এর মাপে, আর সাইট অচেনা কিছু পাঠাতে পারে না
message = helper.phone_message
assert message("down", 1, 2, 576, 1280).hex() == "0200fffffffffffffffe00000001000000020240" "0500ffff0000000000000000"
assert message("up", 1, 2, 576, 1280)[22:24] == b"\0\0" and len(message("move", 0, 0, 9, 9)) == 32
assert message("scroll", 1, 2, 576, 1280, -99)[13:].hex() == "0000800100000000"
assert message("key", "back").hex() == "0000" "00000004" + "0" * 16 + "0001" "00000004" + "0" * 16
assert message("key", "Enter")[2:6].hex() == "00000042"
assert message("text", "hi").hex() == "01000000026869"
assert message("text", "আ").hex() == "09" + "0" * 16 + "01" "00000003" "e0a686"
assert message("text", "a\nb")[0] == 9 and message("display", False) == b"\x0a\0" and message("rotate") == b"\x0b"
for wrong in (["key", "camera"], ["text", 5], ["display"], ["tap", 1, 2, 3, 4], ["down", "1", 2, 3, 4], ["down", 1], ["down", 1, 2, 3, 99999]):
    try:
        message(*wrong)
    except (ValueError, KeyError, TypeError, IndexError, AttributeError, helper.struct.error):
        continue
    raise AssertionError(wrong)
# কপি, কাট, সব বাছাই আর পেস্ট
assert message("copy") == b"\x08\x01" and message("cut") == b"\x08\x02"
assert message("selectall").hex() == "0000" "0000001d" "00000000" "00003000" "0001" "0000001d" "00000000" "00003000"
assert message("paste", "hi").hex() == "09" + "0" * 16 + "01" "00000002" "6869"
try:
    message("paste", 5)
except AttributeError:
    pass
else:
    raise AssertionError("paste")

# অ্যাপ খোলা: শুধু ফোনের তালিকায় থাকলে; বেশি ব্যবহারেরগুলো আগে, সমান হলে নামে
def fake_adb(*args, binary=False):
    said.append(args)
    if "exec-out" in args:
        return json.dumps([{"id": i, "name": n} for i, n in (("a.one", "Zed"), ("a.two", "beta"), ("a.three", "Alpha"))])
    if "usagestats" in args:
        return ('  package=a.one totalTimeUsed="1:00" appLaunchCount=2 \n  package=a.two totalTimeUsed="0" appLaunchCount=0 \n'
                '  package=a.one lastTimeUsed="x y" appLaunchCount=3 \n')
    return "List\nA\tdevice\n"


said, real_adb, helper.adb = [], helper.adb, fake_adb
assert [app["id"] for app in helper.phone_apps()["apps"]] == ["a.one", "a.three", "a.two"]
assert any("rm" in args for args in said)  # ফোনে কিছু ফেলে রাখি না
helper.adb = real_adb
assert message("app", "a.two") == b"\x10\x05a.two"
for wrong in ("com.other", "a.two;reboot", "?a", "", 5, None):
    try:
        message("app", wrong)
    except ValueError:
        continue
    raise AssertionError(wrong)

# ফোনের খবর পড়া: টুকরো হয়ে আসা বাংলা লেখা আর ack; আসল clipboard ছোঁয়া হয় না
got = []
helper.set_clipboard = got.append
phone, pc = socket.socketpair()
reader = threading.Thread(target=helper.device_messages, args=(pc,))
reader.start()
word = "বাংলা লেখা".encode()
packet = b"\x01" + bytes(8) + b"\x00" + len(word).to_bytes(4, "big") + word
helper.phone_sent.append("বাংলা লেখা")  # পিসি থেকে পাঠানো লেখা ফিরে এলে বাদ, পরেরবার কপি করলে আসে
packet += packet
for start in range(0, len(packet), 4):
    phone.sendall(packet[start:start + 4])
phone.close()
reader.join(5)
pc.close()
assert not reader.is_alive() and got == ["বাংলা লেখা"]

# ছবি চেনা শুরুর বাইটে
for head, kind in ((b"\x89PNG\r\n\x1a\n", "png"), (b"\xff\xd8\xff\xe0", "jpg"), (b"RIFF\0\0\0\0WEBP", "webp"),
                   (b"GIF89a", "gif"), (b"<svg></svg>", None), (b"", None)):
    assert helper.image_type(head) == kind
assert helper.pick_phone("List of devices attached\nA\tunauthorized\nB\tdevice\n") == "B"
for listing, why in (("List of devices attached\n\n", "none"), ("List\nA\tunauthorized\n", "unauthorized")):
    try:
        helper.pick_phone(listing)
    except helper.PhoneOff as e:
        assert str(e) == why
    else:
        raise AssertionError(why)

# Camo: আসল ফোন ছাড়া, নকল ভিডিও দিয়ে
made, mode = [], "run"


def fake_stream(site, options, app=None):
    made.append(app)
    if mode == "nophone":
        raise helper.PhoneOff("none")
    yield b"x"
    if mode == "run":
        site.recv(1)  # stop() দরজা বন্ধ করা পর্যন্ত


helper.phone_stream = fake_stream
helper.adb = lambda *args, **kw: "List\nA\tdevice\n"
camo = helper.Camo()
camo.start()
camo.start()
assert camo.on and made == [helper.CAMO_APP]
camo.stop()
assert not camo.on and not camo.thread.is_alive()
mode = "nophone"
try:
    camo.start()
except helper.PhoneOff:
    pass
else:
    raise AssertionError("camo")
assert not camo.on
mode = "ends"  # তার খুলে গেলে যেমন নিজে থামে
camo.start()
camo.thread.join(2)
assert not camo.on
print("ok: helper")
