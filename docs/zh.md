# OAW 设备接入指南

[文档首页](../README.md) · [安全反馈](../SECURITY.md) · [English](en.md)

在仓库根目录使用 Node 24 和 Python 3.12。以下离线测试只用标准库、临时密钥与模拟接口。无需账号，也不访问真实站点。

```sh
node --test tests/interop.test.mjs
```

若需查询某个站点，给下列命令传入选定的 HTTPS 源。两例均只读 /api/compatibility，不发设备标识，不保存凭据。示例地址保留作占位。

```sh
node examples/read.mjs https://example.invalid
python examples/read.py https://example.invalid
```

签名接口由调用方传入，仅返回 64 字节 Ed25519 原始签名。导入和构造均不发请求。以下为函数体内的调用例子，读取本人设备、发送指定消息并监听工作区摘要是三个独立操作。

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

Python 与 JavaScript 共享 JSON 传输范围。独立事件连接器和可停止监听器目前仅 JavaScript 提供。默认重连仅限传输中断，遇到撤权、过期游标或旧站不支持摘要会停止。调用方保存游标，按事件编号处理重投。普通工作区消息对区内成员可见。SDK 不运行模型、不发起注册、不自行订阅或恢复授权。

[HTTP profile · 协议与限制](../protocol/http.md) · [English](./en.md)
