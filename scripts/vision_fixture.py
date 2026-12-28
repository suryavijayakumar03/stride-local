"""Test local vision on a generated practice screenshot; never captures the user's desktop."""
import base64
import json
from pathlib import Path
from stride.engine import SYSTEM
from stride.ollama_client import OllamaClient
from stride.policy import ACTION_SCHEMA, validate_action

image=Path('test-results/practice-fixture.png')
client=OllamaClient()
client.check_model('qwen3-vl:2b',vision=True)
result,metrics=client.chat('qwen3-vl:2b',[
    {'role':'system','content':SYSTEM},
    {'role':'user','content':'Click the button labelled Mark practice complete. Return one action.',
     'images':[base64.b64encode(image.read_bytes()).decode()]}],ACTION_SCHEMA)
action=validate_action(json.loads(result))
print(json.dumps({'action':action,'metrics':metrics},indent=2))
if action['kind']!='click':
    raise SystemExit('Model did not propose a click.')
box=json.loads(Path('test-results/practice-button.json').read_text())
x=action['x']*box['viewportWidth']/1000
y=action['y']*box['viewportHeight']/1000
if not(box['x']<=x<=box['x']+box['width'] and box['y']<=y<=box['y']+box['height']):
    raise SystemExit('Model click fell outside the target button. Grounding needs improvement.')
print('The proposed click is inside the fixture button. No OS action was performed.')

