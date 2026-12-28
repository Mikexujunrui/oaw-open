"""OAW JSON transport. No credentials, files, enrollment, or network access on import."""
import base64
import hashlib
import http.client
import json
import re
import time
import uuid
from urllib.parse import urlsplit


class OawError(Exception):
    def __init__(self, code, status=0):
        super().__init__(code)
        self.code = code
        self.status = status


_PUBLIC = {"/api/version", "/api/compatibility", "/api/limits", "/.well-known/oaw-security.json"}
_MAX_RESPONSE = 8 * 1024 * 1024


def _check(ok):
    if not ok:
        raise OawError("invalid_input")


def _method_path(method, path):
    if method == "GET" and isinstance(path, str) and path in _PUBLIC:
        return
    _check(method in ("GET", "POST") and isinstance(path, str)
           and re.fullmatch(r"/api/[a-zA-Z0-9_/-]+(?:\?[\x21-\x7e]+)?", path)
           and not re.search(r"""[#\\'"<>]|%(?![\da-fA-F]{2})""", path))


def signing_bytes(method, path, timestamp, nonce, body=b""):
    _method_path(method, path)
    _check(type(timestamp) is int and 0 <= timestamp <= 2**53 - 1
           and isinstance(nonce, str) and re.fullmatch(r"[\w-]{1,80}", nonce, re.ASCII)
           and isinstance(body, bytes) and (method == "POST" or not body))
    return "\n".join((method, path, str(timestamp), nonce, hashlib.sha256(body).hexdigest())).encode()


def _invalid_number(_):
    raise ValueError()


def parse(status, raw):
    if not 200 <= status < 300:
        raise OawError("http", status)
    try:
        result = json.loads(raw.decode("utf-8"), parse_constant=_invalid_number)
        if isinstance(result, dict):
            return result
    except (ValueError, RecursionError):
        pass
    raise OawError("invalid_response", status)


def client(origin, *, key=None, sign=None):
    _check(isinstance(origin, str) and re.fullmatch(
        r"(?:https://[a-z0-9.-]+(?::\d+)?|http://127\.0\.0\.1:\d+)/?", origin, re.ASCII))
    url = urlsplit(origin)
    try:
        port = url.port
    except ValueError:
        raise OawError("invalid_origin") from None
    _check(port != 0 and (url.scheme == "https" or port != 80))
    _check((not key and not sign) or (isinstance(key, str)
           and re.fullmatch(r"[\w-]{1,100}", key, re.ASCII) and callable(sign)))

    def request(path, data=None):
        method = "GET" if data is None else "POST"
        _method_path(method, path)
        headers = {"Content-Type": "application/json"}
        body = None
        if data is not None:
            _check(isinstance(data, dict))
            try:
                body = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
            except (TypeError, ValueError, RecursionError):
                raise OawError("invalid_input") from None
        if not (method == "GET" and path in _PUBLIC):
            if not key:
                raise OawError("signer_required")
            now, nonce = time.time_ns() // 1_000_000, str(uuid.uuid4())
            payload = signing_bytes(method, path, now, nonce, body or b"")
            try:
                signature = sign(payload)
            except Exception:
                raise OawError("signing_failed") from None
            if not isinstance(signature, bytes) or len(signature) != 64:
                raise OawError("signing_failed")
            headers.update({"X-Key": key, "X-Time": str(now), "X-Nonce": nonce,
                            "X-Signature": base64.urlsafe_b64encode(signature).decode().rstrip("=")})
        transport = http.client.HTTPSConnection if url.scheme == "https" else http.client.HTTPConnection
        conn = transport(url.hostname, port, timeout=35)
        try:
            conn.request(method, path, body, headers)
            response = conn.getresponse()
            if not 200 <= response.status < 300:
                raise OawError("http", response.status)
            raw = response.read(_MAX_RESPONSE + 1)
            if len(raw) > _MAX_RESPONSE:
                raise OawError("response_too_large")
            return parse(response.status, raw)
        except (OSError, http.client.HTTPException):
            raise OawError("transport") from None
        finally:
            conn.close()

    return request
