import json
from pathlib import Path
import sys
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "sdk/python"))
from oaw import signing_bytes, parse, OawError, client


def fails(fn, code, status=0):
    try:
        fn()
    except OawError as e:
        assert (str(e), e.status) == (code, status)
        return
    raise AssertionError(code)


vectors = json.loads((ROOT / "protocol/vectors.json").read_text(encoding="utf-8"))
results = []
for v in vectors["requests"]:
    raw = signing_bytes(v["method"], v["path"], v["time"], v["nonce"], bytes.fromhex(v["bodyHex"]))
    assert raw.decode() == v["expected"]
    results.append(raw.hex())
for v in vectors["responses"]:
    def decode():
        return parse(v["status"], v["body"].encode())
    if "error" in v:
        fails(decode, v["error"], v["status"])
    else:
        assert decode() == v["result"]

with patch("http.client.HTTPSConnection") as transport:
    def bad_signer(_):
        raise RuntimeError("untrusted")
    request = client("https://example.invalid", key="demo", sign=bad_signer)
    fails(lambda: request("/api/me"), "signing_failed")
    fails(lambda: request("//example.invalid"), "invalid_input")
    fails(lambda: client("https://example.invalid")("/api/me"), "signer_required")
    transport.assert_not_called()
    conn = transport.return_value
    response = conn.getresponse.return_value
    response.status = 302
    fails(lambda: request("/api/version"), "http", 302)
    assert "X-Key" not in conn.request.call_args.args[3]
    conn.request.assert_called_once()
    response.status = 200
    response.read.return_value = b'{"event":9}'
    signed = []
    request = client("https://example.invalid", key="demo", sign=lambda b: signed.append(b) or bytes(64))
    assert request("/api/messages", {"text": "你好"}) == {"event": 9}
    method, path, body, headers = conn.request.call_args.args
    assert body == '{"text":"你好"}'.encode()
    assert signed == [signing_bytes(method, path, int(headers["X-Time"]), headers["X-Nonce"], body)]
    conn.request.side_effect = OSError("untrusted")
    fails(lambda: request("/api/version"), "transport")

print(json.dumps(results))
