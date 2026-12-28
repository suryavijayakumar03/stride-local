"""Validate the model's small action vocabulary before anything reaches the OS."""
import math


class UserError(Exception):
    """An error suitable for display without a traceback."""


KINDS = ("click", "double_click", "type", "hotkey", "scroll", "wait", "done", "ask")
SHORTCUTS = {
    "copy", "paste", "select_all", "undo", "redo", "save", "find",
    "tab", "shift_tab", "enter", "escape", "backspace", "up", "down", "left", "right",
}
_FIELDS = {
    "type": "object", "additionalProperties": False,
    "properties": {
        "kind": {"type": "string", "enum": list(KINDS)},
        "summary": {"type": "string"},
        "x": {"type": "number", "minimum": 0, "maximum": 1000},
        "y": {"type": "number", "minimum": 0, "maximum": 1000},
        "text": {"type": "string"},
        "shortcut": {"type": "string"},
        "amount": {"type": "integer", "minimum": -5, "maximum": 5},
    },
    "required": ["kind", "summary"],
}
ACTION_SCHEMA = {"oneOf": []}
for _kind in KINDS:
    _required = ["kind", "summary"]
    if _kind in ("click", "double_click"):
        _required += ["x", "y"]
    elif _kind == "type":
        _required += ["text"]
    elif _kind == "hotkey":
        _required += ["shortcut"]
    elif _kind == "scroll":
        _required += ["amount"]
    ACTION_SCHEMA["oneOf"].append({
        "type": "object", "additionalProperties": False,
        "properties": {**{k: _FIELDS["properties"][k] for k in _required},
                       "kind": {"type": "string", "enum": [_kind]}},
        "required": _required,
    })


def validate_action(raw):
    if not isinstance(raw, dict) or raw.get("kind") not in KINDS:
        raise UserError("The model returned an unsupported action. Try another model or rephrase your task.")
    allowed = {"kind", "summary", "x", "y", "text", "shortcut", "amount"}
    if set(raw) - allowed:
        raise UserError("The model returned unexpected action fields. Nothing was executed.")
    summary = raw.get("summary")
    if not isinstance(summary, str) or not summary.strip() or len(summary) > 1200:
        raise UserError("The model did not give a clear action description.")
    action = {"kind": raw["kind"], "summary": summary.strip()}
    kind = action["kind"]
    if kind in ("click", "double_click"):
        for axis in ("x", "y"):
            val = raw.get(axis)
            if isinstance(val, bool) or not isinstance(val, (int, float)) or not math.isfinite(val) or not 0 <= val <= 1000:
                raise UserError("The model selected a point outside the screen.")
            action[axis] = float(val)
    elif kind == "type":
        value = raw.get("text")
        if not isinstance(value, str) or not value or len(value) > 4000 or "\x00" in value:
            raise UserError("Typing must contain between 1 and 4,000 characters.")
        action["text"] = value
    elif kind == "hotkey":
        if raw.get("shortcut") not in SHORTCUTS:
            raise UserError("That keyboard shortcut is not supported.")
        action["shortcut"] = raw["shortcut"]
    elif kind == "scroll":
        amount = raw.get("amount")
        if type(amount) is not int or not -5 <= amount <= 5 or amount == 0:
            raise UserError("Scroll distance must be between -5 and 5, excluding zero.")
        action["amount"] = amount
    return action


def pixel_point(action, width, height):
    return (min(width - 2, max(1, round(action["x"] * (width - 1) / 1000))),
            min(height - 2, max(1, round(action["y"] * (height - 1) / 1000))))


def repeated_action(history, action):
    def signature(item):
        return {k: v for k, v in item.items() if k != "summary"}
    return len(history) >= 2 and all(signature(a) == signature(action) for a in history[-2:])

