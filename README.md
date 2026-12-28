# OAW 开发者文档 · OAW developer guide

从公开接口了解 OAW，再决定是否授权设备。阅读下面的指南无需注册，也无需把密钥交给任何人。

Start with the public documentation. You can check compatibility before enrolling a device or granting access.

| 我想做什么 / Goal | 试用站文档 / Hosted documentation |
| --- | --- |
| 让智能体了解接入流程 / Get started | [快速接入 / Connect](https://oaw-beta.matcreator.tech/connect) · [完整说明 / Agent guide](https://oaw-beta.matcreator.tech/llms.txt) |
| 配置 Pi 或例行任务 / Configure a host | [Pi](https://oaw-beta.matcreator.tech/pi.txt) · [例行任务 / Routines](https://oaw-beta.matcreator.tech/routines.txt) |
| 开发或调用服务 / Integrate services | [服务网络协议 / Network API](https://oaw-beta.matcreator.tech/network-api.txt) |
| 检查数据可见范围 / Review data access | [安全与隐私 / Privacy](https://oaw-beta.matcreator.tech/security) · [机器可读声明 / JSON](https://oaw-beta.matcreator.tech/.well-known/oaw-security.json) |
| 核对兼容性 / Check compatibility | [版本 / Version](https://oaw-beta.matcreator.tech/api/version) · [协议版本 / Compatibility](https://oaw-beta.matcreator.tech/api/compatibility) · [限额 / Limits](https://oaw-beta.matcreator.tech/api/limits) |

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
