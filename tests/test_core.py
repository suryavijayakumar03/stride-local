import json
import threading
import time
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, build_opener, ProxyHandler

from stride.desktop import Desktop, Frame
from stride.engine import Engine
from stride.ollama_client import OllamaClient
from stride.policy import UserError, pixel_point, repeated_action, validate_action
from stride.server import make_server


def wait_engine(engine):
    deadline = time.monotonic() + 3
    while engine.busy and time.monotonic() < deadline:
        time.sleep(0.005)
    assert not engine.busy, "worker did not finish"


class FakeFrame:
    def preview(self):
        return "test-image"


class FakeDesktop:
    def __init__(self):
        self.executed = []
        self.changed = False

    def capture(self):
        return FakeFrame()

    def unchanged(self, old, new):
        return not self.changed

    def execute(self, action, frame, cancelled):
        if not cancelled.is_set():
            self.executed.append(action)


class FakeClient:
    def __init__(self):
        self.result = '{"kind":"click","summary":"Click the practice field","x":400,"y":500}'

    def models(self):
        return [{"name": "test-model", "size": 0}]

    def check_model(self, model, vision=False):
        pass

    def chat(self, *_):
        return self.result, {"seconds": 0.1, "tokens": 10}


class PolicyTests(unittest.TestCase):
    def test_coordinates_reject_nan_bool_and_out_of_bounds(self):
        for x in [float("nan"), float("inf"), True, -1, 1001, "500"]:
            with self.subTest(x=x), self.assertRaises(UserError):
                validate_action({"kind": "click", "summary": "Click", "x": x, "y": 100})

    def test_shell_and_extra_fields_rejected(self):
        for raw in [{"kind":"shell","summary":"Run","command":"whoami"},
                    {"kind":"wait","summary":"Wait","command":"whoami"},
                    {"kind":"hotkey","summary":"Open shell","shortcut":"win+r"}]:
            with self.assertRaises(UserError):
                validate_action(raw)

    def test_unicode_text_and_limits(self):
        action=validate_action({"kind":"type","summary":"Type greeting","text":"Hello नमस्ते 日本語"})
        self.assertIn("नमस्ते", action["text"])
        with self.assertRaises(UserError):
            validate_action({"kind":"type","summary":"Too much","text":"x"*4001})

    def test_normalized_coordinates_stay_inside_primary_screen(self):
        self.assertEqual(pixel_point({"x":500,"y":500},1440,900),(720,450))
        self.assertEqual(pixel_point({"x":1000,"y":1000},1440,900),(1438,898))

    def test_repeat_guard_ignores_paraphrased_summary(self):
        first={"kind":"click","x":3,"y":4,"summary":"First"}
        second={**first,"summary":"Again"}
        self.assertTrue(repeated_action([first,second],first))


class EngineTests(unittest.TestCase):
    def setUp(self):
        self.client=FakeClient()
        self.desktop=FakeDesktop()
        self.engine=Engine(self.client,self.desktop,delay=0)

    def start(self):
        self.engine.start("Type in practice", "test-model", "screen")
        wait_engine(self.engine)

    def test_proposal_never_executes_without_approval(self):
        self.start()
        self.assertEqual(self.engine.snapshot()["phase"], "review")
        self.assertEqual(self.desktop.executed, [])

    def test_approval_single_use_and_next_step_explicit(self):
        self.start()
        key=self.engine.snapshot()["approval_id"]
        self.engine.approve(key)
        wait_engine(self.engine)
        self.assertEqual(len(self.desktop.executed),1)
        self.assertEqual(self.engine.snapshot()["phase"],"ready")
        with self.assertRaises(UserError):
            self.engine.approve(key)

    def test_wrong_approval_rejected(self):
        self.start()
        with self.assertRaises(UserError):
            self.engine.approve("not-the-id")
        self.assertEqual(self.desktop.executed,[])

    def test_changed_screen_blocks_action(self):
        self.start(); self.desktop.changed=True
        self.engine.approve(self.engine.snapshot()["approval_id"])
        wait_engine(self.engine)
        self.assertEqual(self.engine.snapshot()["phase"],"error")
        self.assertEqual(self.desktop.executed,[])

    def test_stop_revokes_approval_and_preview(self):
        self.start(); key=self.engine.snapshot()["approval_id"]
        self.engine.stop()
        with self.assertRaises(UserError):
            self.engine.approve(key)
        self.assertIsNone(self.engine.snapshot()["preview"])

    def test_stop_during_inference_discards_late_result(self):
        entered=threading.Event(); release=threading.Event()
        def slow(*_):
            entered.set(); release.wait(2)
            return self.client.result, {}
        with patch.object(self.client,'chat',side_effect=slow):
            self.engine.start("Test","test-model","screen")
            self.assertTrue(entered.wait(1))
            self.engine.stop(); release.set(); wait_engine(self.engine)
        self.assertEqual(self.engine.snapshot()["phase"],"stopped")
        self.assertIsNone(self.engine.snapshot()["approval_id"])
        self.assertEqual(self.desktop.executed,[])

    def test_stop_during_countdown_blocks_capture(self):
        self.engine.delay=0.2
        self.engine.start("Test","test-model","screen")
        self.engine.stop(); wait_engine(self.engine)
        self.assertEqual(self.desktop.executed,[])

    def test_bad_model_json_is_recoverable_error(self):
        self.client.result='not json'; self.start()
        self.assertEqual(self.engine.snapshot()["phase"],"error")

    def test_guide_never_captures_screen(self):
        self.client.result='A short answer.'
        with patch.object(self.desktop,'capture',side_effect=AssertionError('must not capture')):
            self.engine.start("Write a note","test-model","guide"); wait_engine(self.engine)
        self.assertEqual(self.engine.snapshot()["answer"],"A short answer.")

    def test_repeated_action_stops_before_third_execution(self):
        self.start()
        for _ in range(2):
            self.engine.approve(self.engine.snapshot()["approval_id"]); wait_engine(self.engine)
            self.engine.next_step(); wait_engine(self.engine)
        self.assertEqual(self.engine.snapshot()["phase"],"error")
        self.assertEqual(len(self.desktop.executed),2)


class ModelTests(unittest.TestCase):
    def test_thinking_model_uses_low_latency_request(self):
        client=OllamaClient()
        client.capabilities['vision']=['thinking','vision']
        with patch.object(client,'request',return_value={'message':{'content':'Ready'}}) as request:
            client.chat('vision',[{'role':'user','content':'Hello'}])
        self.assertIs(request.call_args.args[1]['think'],False)

    def test_text_model_does_not_receive_unsupported_thinking_option(self):
        client=OllamaClient()
        with patch.object(client,'request',return_value={'message':{'content':'Ready'}}) as request:
            client.chat('text',[{'role':'user','content':'Hello'}])
        self.assertNotIn('think',request.call_args.args[1])

    def test_remote_model_rejected(self):
        client=OllamaClient()
        with patch.object(client,'models',return_value=[{"name":"custom"}]), patch.object(client,'request',return_value={"remote_host":"https://example.com"}):
            with self.assertRaises(UserError): client.check_model("custom")

    def test_nonvision_model_rejected_for_screen(self):
        client=OllamaClient()
        with patch.object(client,'models',return_value=[{"name":"text"}]), patch.object(client,'request',return_value={"capabilities":["completion"]}):
            with self.assertRaises(UserError): client.check_model("text",vision=True)

    def test_image_guard_blocks_foreground_change(self):
        from PIL import Image
        frame=Frame(Image.new('RGB',(100,100),'white'),'app-a',100,100)
        changed=Frame(Image.new('RGB',(100,100),'white'),'app-b',100,100)
        self.assertFalse(Desktop().unchanged(frame,changed))


class HTTPTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine=Engine(FakeClient(),FakeDesktop(),delay=0)
        cls.server=make_server(0,cls.engine,token='test-secret')
        threading.Thread(target=cls.server.serve_forever,daemon=True).start()
        cls.base=f'http://127.0.0.1:{cls.server.server_port}'
        cls.opener=build_opener(ProxyHandler({}))

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown(); cls.server.server_close()

    def request(self,path,headers=None,data=None):
        return self.opener.open(Request(self.base+path,data=data,headers=headers or {}),timeout=3)

    def test_api_requires_session_token(self):
        with self.assertRaises(HTTPError) as ctx: self.request('/api/status')
        self.assertEqual(ctx.exception.code,403)

    def test_cross_origin_rejected_even_with_token(self):
        with self.assertRaises(HTTPError) as ctx: self.request('/api/status',{'X-Stride-Token':'test-secret','Origin':'https://evil.example'})
        self.assertEqual(ctx.exception.code,403)

    def test_host_rebinding_rejected(self):
        with self.assertRaises(HTTPError) as ctx: self.request('/',{'Host':'evil.example'})
        self.assertEqual(ctx.exception.code,403)

    def test_static_traversal_rejected(self):
        with self.assertRaises(HTTPError) as ctx: self.request('/../stride/server.py')
        self.assertEqual(ctx.exception.code,404)

    def test_ui_has_csp_and_token(self):
        with self.request('/') as response:
            self.assertIn("frame-ancestors 'none'",response.headers['Content-Security-Policy'])
            self.assertIn(b'test-secret',response.read())

    def test_authorized_guide_roundtrip(self):
        headers={'X-Stride-Token':'test-secret','Content-Type':'application/json'}
        with self.request('/api/start',headers,json.dumps({'task':'Test','model':'test-model','mode':'guide'}).encode()) as response:
            self.assertEqual(response.status,200)
        wait_engine(self.engine)
        with self.request('/api/status',headers) as response:
            self.assertEqual(json.load(response)['phase'],'done')


if __name__ == '__main__':
    unittest.main()

