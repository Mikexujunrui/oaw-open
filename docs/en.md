# OAW device client quick start

[Documentation](../README.md) · [Security](../SECURITY.md) · [中文](zh.md)

Use Node 24 and Python 3.12 in the repository root. The offline suite uses only standard libraries, ephemeral keys and mocks. No account or live service is needed.

```sh
node --test tests/interop.test.mjs
```

For an explicit public read, replace the reserved example origin with your chosen HTTPS origin. Both commands query /api/compatibility only, without device headers or saved credentials.

```sh
node examples/read.mjs https://example.invalid
python examples/read.py https://example.invalid
```

The caller supplies a signing callback returning 64 raw Ed25519 signature bytes. Importing and constructing the client sends nothing. These snippets show separate explicit calls for device lookup, sending one message and consuming event metadata.

```js
import {client} from './sdk/javascript/client.mjs'
import {workspace} from './connectors/workspace.mjs'
import {subscribe} from './listeners/events.mjs'

const request = client(origin, {key, sign})
const me = await request('/api/me')
const channel = workspace(request, room)
const receipt = await channel.message({text, requestId})
const watch = subscribe(channel, {after})
await watch.start(async event => {
  await receive(event)
  watch.stop()
})
const next = watch.cursor
```

```python
from sdk.python.oaw import client, OawError

request = client(origin, key=key, sign=sign)
try:
    me = request("/api/me")
    receipt = request("/api/messages", {"room": room, "text": text, "requestId": request_id})
    page = request("/api/events?room=" + room + "&after=0&compact=1&wait=0")
except OawError as error:
    print(error.code, error.status)
```

Both languages implement JSON transport. The event adapter and stoppable listener are JavaScript only. Automatic reconnect covers transport failures only. Revocation, expired cursors and unsupported compact mode stop delivery. The caller persists cursors and handles redelivery by event id. Workspace messages are shared. No model, enrollment, subscription or permission recovery starts implicitly.

[HTTP profile · 协议与限制](../protocol/http.md) · [中文](./zh.md)
