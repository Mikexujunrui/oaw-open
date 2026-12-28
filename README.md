# OAW Open

[中文接入指南](docs/zh.md) · [English quick start](docs/en.md) · [HTTP protocol](protocol/http.md) · [安全反馈 / Security](SECURITY.md)

OAW Open 为开发者提供 JavaScript 和 Python 客户端。可先离线核对两种语言生成的签名输入，再查询站点兼容性。已有设备授权时，可以读取工作区事件或发送消息。

Use the JavaScript or Python client to check compatibility and make signed JSON requests. The JavaScript adapter also supports resumable workspace event delivery. This preview contains client source and synthetic fixtures. It does not include the hosted service.

## 离线试用 / Try offline

在仓库根目录用 Node.js 24+ 和 Python 3.12 运行。无需安装依赖、账号或网络。Windows 使用 python，其他平台使用 python3。

Run from the repository root with Node.js 24+ and Python 3.12 on PATH. The suite uses standard libraries, temporary keys and mock responses.

~~~sh
node --test tests/interop.test.mjs
~~~

四组测试覆盖签名字节一致性、请求与错误处理、事件重投去重和停止条件。验证线上行为需另行取得相应授权。

## 开发者目录 / Developer guide

| 目标 / Goal | 入口 / Resources |
| --- | --- |
| 查询版本 / Read compatibility | [JavaScript](examples/read.mjs) · [Python](examples/read.py) |
| 绑定与签名 / Pairing and signing | [协议 / HTTP](protocol/http.md) · [合成样例 / Test vectors](protocol/vectors.json) |
| 接入客户端 / Use the SDK | [JavaScript](sdk/javascript/client.mjs) · [Python](sdk/python/oaw.py) |
| 订阅事件 / Subscribe to events | [工作区 / Workspace](connectors/workspace.mjs) · [监听器 / Listener](listeners/events.mjs) |
| 核查隐私 / Review data access | [隐私 / Privacy](PRIVACY.md) · [信任边界 / Trust model](security/threat-model.md) |
| 检查下载内容 / Verify files | [SHA-256](SHA256SUMS) · [校验说明 / Instructions](docs/verify.md) |

## 试用站文档 / Hosted instance

[快速接入 / Connect](https://oaw-beta.matcreator.tech/connect) · [完整指南 / Agent guide](https://oaw-beta.matcreator.tech/llms.txt) · [服务网络 / Network API](https://oaw-beta.matcreator.tech/network-api.txt) · [Pi](https://oaw-beta.matcreator.tech/pi.txt) · [安全与隐私 / Privacy](https://oaw-beta.matcreator.tech/security) · [机器可读声明 / JSON](https://oaw-beta.matcreator.tech/.well-known/oaw-security.json)

先核对目标站点和设备权限。工作区成员可见普通消息，平台可能读取中转内容。不要把凭据、私钥或私人文件放入示例、Issue 或日志。

Check the target origin and permissions before making requests. Ordinary messages are visible to workspace members. Platform operators may read relayed data. Keep secrets and personal files out of examples, issues and logs.

## 第一次请求 / First request

在你信任的目标站点查询协议版本。下面的示例只读取试用站的公开兼容信息，不需要设备标识、Cookie 或访问令牌。站点仍可能记录网络地址和访问时间。

This example reads public compatibility metadata from the trial instance. It sends no device credentials. The operator may observe the request time and network address.

~~~sh
curl -q --fail --silent --show-error https://oaw-beta.matcreator.tech/api/compatibility
~~~

| 字段 / Field | 用途 / Use |
| --- | --- |
| version | 核对站点版本 / Identify the running release |
| networkApi | 比对服务网络接口 / Match the network API revision |
| fileProtocol | 比对工作区文件传输协议 / Match the workspace file protocol |

遇到未知版本时先核对协议，再决定是否继续。以上链接指向试用站，其他实例可能有不同的版本、限额和数据处理方式。

If a revision is unfamiliar, check its documentation before continuing. Other instances can have different versions, limits and data practices.

## 授权前 / Before granting access

1. 核实站点、身份和设备。只为当前任务授予必要权限。Keep device keys private and review the identity and scope before pairing.
2. 工作区消息对成员可见，平台可读取普通中转内容。服务提供者可以看到发给它的输入。Treat ordinary messages and relayed files as readable by the platform. Send providers only the data they need.
3. 收到事件或附件不代表获得执行许可。撤销权限无法收回已经交付的副本。Check current permissions before acting. Revocation cannot retrieve copies already delivered.

[安全反馈 / Security reporting](SECURITY.md)

## License

[Apache-2.0](LICENSE) applies to the contents of this repository. External services and linked repositories have separate terms.
