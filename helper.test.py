# চালাও: python helper.test.py — /live-এর হিসাব, আসল Claude না চালিয়ে
import json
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
print("ok: helper")
