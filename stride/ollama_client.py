"""Local-only Ollama transport; proxy environment variables are deliberately ignored."""
import json
import socket
import urllib.error
import urllib.request

from .policy import UserError

BASE = "http://127.0.0.1:11434"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise UserError("Ollama redirected this request. Stride only connects directly to local Ollama.")


class OllamaClient:
    def __init__(self):
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
        self.capabilities = {}

    def request(self, route, data=None, timeout=8):
        req = urllib.request.Request(BASE + route, data=None if data is None else json.dumps(data).encode(),
                                     headers={"Content-Type": "application/json"})
        try:
            with self.opener.open(req, timeout=timeout) as response:
                return json.load(response)
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                raise UserError("That model is not installed. Open Ollama and pull it first.") from exc
            raise UserError(f"Ollama returned HTTP {exc.code}. Check its logs or choose a smaller model.") from exc
        except (urllib.error.URLError, OSError, socket.timeout) as exc:
            raise UserError("Ollama is unavailable or took too long. Open Ollama, check the model, and try again.") from exc
        except (ValueError, TypeError) as exc:
            raise UserError("Ollama returned an unreadable response.") from exc

    def models(self):
        return [{"name": m["name"], "size": m.get("size", 0)}
                for m in self.request("/api/tags").get("models", [])
                if "cloud" not in m.get("name", "").lower()]

    def check_model(self, model, vision=False):
        if not isinstance(model, str) or len(model) > 160 or "cloud" in model.lower():
            raise UserError("Choose an installed local model. Cloud models are disabled.")
        installed = {m["name"] for m in self.models()}
        if model not in installed:
            raise UserError("Choose a model from the installed-model list.")
        info = self.request("/api/show", {"model": model})
        if info.get("remote_host") or info.get("remote_model"):
            raise UserError("This model uses a remote service. Choose a local model.")
        if vision and "vision" not in info.get("capabilities", []):
            raise UserError("Screen tasks need a vision model. Run: ollama pull qwen3-vl:4b")
        self.capabilities[model] = info.get("capabilities", [])

    def chat(self, model, messages, schema=None):
        body = {"model": model, "messages": messages, "stream": False,
                "keep_alive": "5m", "options": {"temperature": 0, "num_ctx": 8192, "num_predict": 1000}}
        if schema:
            body["format"] = schema
        if "thinking" in self.capabilities.get(model, []):
            body["think"] = False
        result = self.request("/api/chat", body, timeout=180)
        content = result.get("message", {}).get("content", "")
        if not isinstance(content, str) or not content.strip():
            raise UserError("The model returned an empty answer. Try again or choose a different model.")
        return content, {
            "seconds": round(result.get("total_duration", 0) / 1e9, 1),
            "tokens": result.get("eval_count", 0),
        }

