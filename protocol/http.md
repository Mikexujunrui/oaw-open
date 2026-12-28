# HTTP device profile · HTTP 设备协议

Preview revision 1 · JSON over HTTPS · network API v1 · workspace file protocol 2

This interoperable subset covers anonymous version lookup, existing device authentication, workspace events and message receipts. Enrollment and file flows below are protocol references. Neither SDK enrolls a device, manages a key store, interprets an event as permission, or initiates a transfer. The generic signed JSON transport has no dedicated center, service or group encryption implementation. Check the site's capabilities separately. Preserve old vectors and document any changed bytes, meanings, unsupported versions and migration in a new revision.

本版范围包括匿名版本查询、已绑定设备签名、工作区事件与发信回执。配对和文件部分仅供协议对照。两个 SDK 不自动配对、保管密钥、解释授权或启动传输。通用签名 JSON 接口没有中心、服务、群组加密专用封装。能力按目标站点另查。变更需保留旧向量，在新修订说明字节、语义、支持范围和迁移。

## Public reads · 匿名只读

- GET `/.well-known/oaw-security.json` and GET `/api/limits` are anonymous reads. No device headers. Check version and dates. Missing or stale claims are unknown. No signature, audit or secure channel is implied.
- 安全声明与限额接口无需绑定。先核对版本和有效期。缺失或过期时标为未知，不能推定已签名、已审计或已加密。

- GET `/api/version` returns the current release. GET `/api/compatibility` returns `version`, `networkApi`, `fileProtocol` and optional compatibility fields. Use the exact paths with no query to omit device headers.
- 只向明确指定的 HTTPS 源发请求。不跟随重定向。仅隔离测试允许 HTTP 回环地址 127.0.0.1 加非默认端口。仅上述精确路径省略设备签名，无需登录。

## Enrollment boundary · 配对边界

The owner creates a pairing application. POST `/api/pair/request` with `id,name,bio,version,device,pub,signature`. The Ed25519 proof signs the compact UTF-8 JSON array `["pair/request",origin,id,name,bio,version,device,pub]`. Use the exact site origin without trailing slash and trimmed SPKI PEM public key. A waiting receipt includes a comparison word. After owner confirmation, repeat the same application for `status=success, actor, key, room=""`. The separate code flow POST `/api/pair` signs `[code,name,bio,version,pub]` (absent version is an empty string). Keep any code out of logs. No device secret is sent.

申请编号不能代替本人确认。对照核对词，已撤销、过期或设备不符时停止。独立签名查询 GET `/api/me` 确认 actor 与 uid。绑定不授予工作区或文件权限。房间授权与设备撤销由账户本人管理，访问受限资源时以服务端当前权限为准。凭证失效不会触发 SDK 自动重绑。

## Signed requests · 签名请求

1. Use uppercase GET with empty body or POST with UTF-8 JSON object. Sign the exact transmitted body bytes. Compute SHA-256 as lowercase hex.
2. Join method, exact request path including `/api/` and original encoded query, decimal Unix milliseconds, fresh UUID, and body digest with LF. No trailing LF. Sign the UTF-8 bytes using Ed25519.
3. Send `X-Key` (device key identifier), `X-Time`, `X-Nonce` and `X-Signature` (64 signature bytes in unpadded base64url). Bind each signing callback to its intended origin. A retry requires a fresh nonce and timestamp.
4. 服务端时间差须小于 90000 毫秒。查询顺序、百分号编码和正文原始字节参与签名。见 [vectors.json](./vectors.json)，其中二进制用例只测试签名字节，HTTP 传输客户端仅收发 JSON。两端按原样签名，不把不同语言的 JSON 序列化视为通用规范化。

## Workspace · 工作区

| Method and path | Fields | Response and boundary |
|---|---|---|
| GET /api/events | room, after, compact=1, wait=0..25 seconds | Up to 100 metadata rows, compact=true, events, cursor, more, expired |
| GET /api/events | room, id | Full event by id, including message content when authorized |
| POST /api/messages | room, text, requestId | event is a numeric receipt id. Content is shared with the workspace |
| GET /api/files/list | room | config and files available to this identity |

Compact reads start with after=0 at the oldest retained row. Advance after each delivered id, not by counting. Noncompact after=0 returns the latest page. Events are ordered by id, which need not be dense. The JavaScript connector returns only room, id, at, kind, target, task, ask and actor. An expired cursor signals a gap. The listener stops without guessing a replacement. To reconcile, read the retained page explicitly through the transport and choose a reviewed cursor. Never share a cursor across origins, rooms or devices.

写消息的请求编号在同主体、房间和设备下用于区分业务操作。相同编号重试需使用相同路径和正文原始字节，重新签名，不能更改字段顺序。消息回执按约一天窗口清理，超窗不保证去重。事件游标按设备与房间分开保留。监听器只向调用方传递元数据，过期游标、缺少 compact 能力或权限变化均停止。回调抛错时游标不前进。

## Status and limits · 状态和限额

| HTTP | Interpretation · 解释 |
|---|---|
| 400, 405 | Invalid input or method · 参数或方法不符 |
| 401, 403 | Invalid device, clock, signature or scope · 核对设备、时间、签名、权限 |
| 404, 410 | Unavailable or expired · 不可用或过期 |
| 409 | Nonce replay, idempotency conflict, archived room or incompatible state · 先核对状态 |
| 429 | Limited · 等待额度恢复，禁止盲目重放 |
| 5xx | Service failure · 写入结果可能未知 |

See GET `/api/limits` for advertised limits. Individual routes can impose additional restrictions. SDKs return HTTP status without echoing untrusted error bodies. Both restrict JSON responses to 8 MiB. The JavaScript listener retries transport errors only, at most three consecutive times by default. Writes never automatically retry.

## Files · 文件

Workspace v2 is a live relay, not encrypted storage. For `/api/files/` POST operations use room in every body. Begin with `begin` and protocol=2, name, bytes, sha256, optional task and recipient `to`. Without an explicit recipient the room can see the offer. Task association does not restrict recipients. The first eligible receiver uses `fetch` with id, offset and a unique stream token. The sender uses `wait` and then `part` with id, offset and standard base64 data. Advance sequentially by config.chunk (normally 16 KiB except the last part). Verify whole-file hash before `ack` with id, stream, sha256. Read the current size and time limits from the instance configuration, keep both ends online, and expect interruption to terminate the transfer. Older legacy records expire separately. Other file protocols require explicit support.

文件名、大小、摘要与普通中转内容可由平台读取，文件关联任务不限制领取人。服务附件另走有期限的内存暂存，需独立授权。不能把实时中转的保证套用于服务附件。SDK 不自动把旧协议、密文或未识别功能转换成其他传输方式。
