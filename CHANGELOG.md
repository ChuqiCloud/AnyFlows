## 0.3.0-rc.4 - 2026-12-15

### 新增

- 管理员可在「渠道管理」中删除渠道。桌面列表和移动端卡片均提供删除入口，确认框会显示渠道名称、编号和删除影响。([#182](https://github.com/ChuqiCloud/AnyFlows/pull/182))

### 改进

- 钱包余额大于 0 且低于提醒阈值时才发送邮件。第二封与首封至少间隔 3 天，第三封与第二封至少间隔 7 天。每个账号累计最多收到 3 封，发送失败不计次数。([#185](https://github.com/ChuqiCloud/AnyFlows/pull/185))
- 按 Token 定价时，缓存读取、5 分钟和 1 小时缓存创建价格可留空，保存时按零计价。批量采用参考价时，上游未提供的缓存价格会保留已填值。输入和输出价格仍为必填项。([#182](https://github.com/ChuqiCloud/AnyFlows/pull/182))
- Responses 流式响应预读失败时，调试日志会记录解码错误类别和解析阶段，方便定位请求中断的原因。([#182](https://github.com/ChuqiCloud/AnyFlows/pull/182))

### 修复

- 修复 Codex 上游返回响应元数据或 WebSocket 耗时事件时，Responses 流式调用可能中断的问题。([#182](https://github.com/ChuqiCloud/AnyFlows/pull/182))
- 修复添加模型时同步的名称、介绍和参考定价已写入表单却未显示的问题。同步后可直接核对和修改各字段。([#182](https://github.com/ChuqiCloud/AnyFlows/pull/182))
- 修复 TypeScript 插件 SDK 在超时后仍可能将处理结果判为成功的问题。超时后返回 `outcome_unknown`，表示无法确认操作是否生效。([#183](https://github.com/ChuqiCloud/AnyFlows/pull/183))

### 构建与维护

- Linux 打包和数据库检查适配托管运行环境，减少重复编译，保留 glibc 2.36 兼容性要求。([#183](https://github.com/ChuqiCloud/AnyFlows/pull/183))
- 同步 PR 优先沿用来源分支名。追加提交时更新原 PR，遇到已被占用的同名分支时单独创建分支，避免覆盖他人的改动。([#184](https://github.com/ChuqiCloud/AnyFlows/pull/184))
- 修复 Linux 打包容器因工作目录属主不同而无法检出代码的问题，并更新前端间接依赖 `semver` 的安全补丁。([#185](https://github.com/ChuqiCloud/AnyFlows/pull/185))

### 升级与兼容

- 从 `v0.3.0-rc.3` 升级无需新增配置或数据库迁移。删除渠道会同时软删除所属凭据，并解除模型、分组和代理池绑定。历史调用记录保留，控制台无法撤销删除。临时暂停分发时请使用「停用」。([#182](https://github.com/ChuqiCloud/AnyFlows/pull/182))
- 升级前成功发送的钱包余额提醒计入 3 封上限，充值或修改阈值不会重置次数。原有去重窗口超过 3 天时按 3 天处理。订阅额度提醒规则不变。([#185](https://github.com/ChuqiCloud/AnyFlows/pull/185))

完整变更：[v0.3.0-rc.3...v0.3.0-rc.4](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-rc.3...v0.3.0-rc.4)。

## 0.3.0-rc.3 - 2026-12-14

### 新增

- Codex 账号列表和上游额度面板新增彩色套餐徽章，显示 Free、Plus、Pro 等套餐。切换账号后不会沿用原账号的徽章，未识别的套餐留空。([#180](https://github.com/ChuqiCloud/AnyFlows/pull/180))

### 改进

- 首页移除产品截图，修复浅色模式下部分区域始终显示深色背景的问题。([#178](https://github.com/ChuqiCloud/AnyFlows/pull/178))

### 修复

- 更新 Codex 查询模型目录时使用的客户端版本，按上游返回的可见性列出模型。兼容缺少顶层指令的 Responses 请求，以及仅在数据中声明事件类型的流式响应。([#180](https://github.com/ChuqiCloud/AnyFlows/pull/180))
- 修复同一账号重试时调试追踪记录丢失的问题，并修正可调度账号处于「待首次使用」状态时的统计。([#180](https://github.com/ChuqiCloud/AnyFlows/pull/180))
- 修复绑定邮箱时验证码无法发送或提交后校验失败的问题。([#177](https://github.com/ChuqiCloud/AnyFlows/pull/177))
- 补齐控制台侧栏的「我的工单」和管理员「工单管理」入口。([#179](https://github.com/ChuqiCloud/AnyFlows/pull/179))

### 升级与兼容

- 升级前请备份数据库、配置和计费 WAL。首次启动会更新验证码和发送频率限制表的用途约束。存在邮箱绑定验证码或对应限流记录时，数据库不允许回退这项迁移。([#177](https://github.com/ChuqiCloud/AnyFlows/pull/177))
- 已有 Codex 账号可重新从上游获取模型，并在「上游额度」中刷新套餐信息。实际可用模型和套餐以上游账号返回的结果为准。([#180](https://github.com/ChuqiCloud/AnyFlows/pull/180))

完整变更：[v0.3.0-rc.2...v0.3.0-rc.3](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-rc.2...v0.3.0-rc.3)。

## 0.3.0-rc.2 - 2026-12-12

### 新增

- 控制台新增「我的工单」和「工单管理」。普通工单可关联平台模型、商户渠道或渠道下的指定模型。共享池和模型广场支持直接发起举报并带入对象，管理员可回复、关闭或重新打开工单。([#175](https://github.com/ChuqiCloud/AnyFlows/pull/175))
- 游客可从顶栏打开共享池，浏览已公开的商户服务、模型和价格。([#167](https://github.com/ChuqiCloud/AnyFlows/pull/167))
- 商户提交入驻申请或服务上架申请时，系统向已绑定邮箱且开启提醒的管理员发送邮件。管理员可在个人资料中关闭提醒，站点可自定义邮件模板。([#172](https://github.com/ChuqiCloud/AnyFlows/pull/172)、[#174](https://github.com/ChuqiCloud/AnyFlows/pull/174))
- 新增中英文文档站，覆盖安装、首次调用、控制台管理和插件开发。发行流程新增 Docker Hub 多架构镜像，Compose 可直接拉取版本镜像。([#165](https://github.com/ChuqiCloud/AnyFlows/pull/165)、[#166](https://github.com/ChuqiCloud/AnyFlows/pull/166)、[#168](https://github.com/ChuqiCloud/AnyFlows/pull/168)、[#169](https://github.com/ChuqiCloud/AnyFlows/pull/169))

### 改进

- 商户添加服务模型时可从目录批量选择，并查看平台参考价。渠道管理分别标明渠道级和 Key 级模型白名单。([#171](https://github.com/ChuqiCloud/AnyFlows/pull/171)、[#173](https://github.com/ChuqiCloud/AnyFlows/pull/173))
- 首页改为展示可核实的产品信息，补齐中英文案。修复模型广场在控制台侧栏未高亮的问题。([#164](https://github.com/ChuqiCloud/AnyFlows/pull/164)、[#170](https://github.com/ChuqiCloud/AnyFlows/pull/170))

### 安全更新

- 将邮件依赖 `lettre` 升级至 `0.11.26`，修复依赖安全审计报告的问题。([#167](https://github.com/ChuqiCloud/AnyFlows/pull/167))

### 升级与兼容

- 升级前备份数据库、配置和计费 WAL。首次启动自动迁移管理员提醒偏好，并创建工单和消息表。已有管理员默认接收审核提醒，实际投递需要配置 SMTP 并绑定邮箱。([#172](https://github.com/ChuqiCloud/AnyFlows/pull/172)、[#174](https://github.com/ChuqiCloud/AnyFlows/pull/174)、[#175](https://github.com/ChuqiCloud/AnyFlows/pull/175))

完整变更：[v0.3.0-rc.1...v0.3.0-rc.2](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-rc.1...v0.3.0-rc.2)。

## 0.3.0-rc.1 - 2026-12-09

本版本是 AnyFlows 0.3.0 的首个发布候选，包含站点导航开关、调用日志计费明细和前端交互调整。

### 新增

- 管理员可在「自定义导航」逐项开启或隐藏公开与控制台顶栏、登录后工作台侧栏的内置入口。共享池的顶栏与侧栏入口分别控制。已有站点默认显示全部入口，页面直链和 API 仍沿用原有访问权限。([#161](https://github.com/ChuqiCloud/AnyFlows/pull/161))

### 改进

- 调用日志按站点计价单位展示实际费用，保留有效小数位。平台请求展示实际应用的分组、模型与峰时倍率，商户请求展示实际成交倍率。([#156](https://github.com/ChuqiCloud/AnyFlows/pull/156))
- 模型广场改为响应式卡片，保留价格和主要状态，协议及运行状态可展开查看。公开页顶栏标记当前页面，首页减少重复入口。([#159](https://github.com/ChuqiCloud/AnyFlows/pull/159)、[#162](https://github.com/ChuqiCloud/AnyFlows/pull/162))
- 商户服务、共享池、商户申请及服务审核的次要操作收进表格行菜单。审核原因仅在拒绝或暂停时显示。([#160](https://github.com/ChuqiCloud/AnyFlows/pull/160))

### 安全更新

- 更新前端的 React Router、cross-spawn 与 minimatch，并升级 Rust 的 serde_json 与 pin-project-lite。([#158](https://github.com/ChuqiCloud/AnyFlows/pull/158)、[#161](https://github.com/ChuqiCloud/AnyFlows/pull/161))

### 升级与兼容

- 首次启动会执行调用日志倍率字段迁移。升级前备份数据库、配置和计费 WAL。已有日志保留原费用，没有倍率快照的历史请求只显示已记录的数据。([#156](https://github.com/ChuqiCloud/AnyFlows/pull/156))

完整变更：[v0.3.0-beta.13...v0.3.0-rc.1](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.13...v0.3.0-rc.1)。

## 0.3.0-beta.13 - 2026-11-28

本版本基于 `v0.3.0-beta.12`，完善渠道健康恢复、商户服务计费和共享池市场体验。

### 新增

- 商户可上架、下架或删除服务，并为模型设置按 Token、按次、免费或表达式定价。下架服务不再进入公开目录和路由候选，历史与账务记录继续保留。([#152](https://github.com/ChuqiCloud/AnyFlows/pull/152))

### 改进

- 渠道健康评分支持渠道级开关和手动恢复。单 Key 渠道对网络错误与 5xx 采用更宽松的熔断阈值；多 Key 渠道按凭据和模型隔离，并在多节点间限制恢复试探。([#150](https://github.com/ChuqiCloud/AnyFlows/pull/150))
- 插件完成安装或授权部署后再进入配置，配置表单仅展示插件实际使用的字段。([#150](https://github.com/ChuqiCloud/AnyFlows/pull/150))
- 调用日志在模型名和协议旁直接显示原始思考强度。([#151](https://github.com/ChuqiCloud/AnyFlows/pull/151))
- 共享池增加顶栏入口，并调整市场页标题、厂商筛选和服务筛选布局。([#152](https://github.com/ChuqiCloud/AnyFlows/pull/152))

### 修复

- 管理员发放和初始化的余额现在可以用于共享池请求，修复余额充足时仍因商户结算额度校验而被拒绝的问题。([#154](https://github.com/ChuqiCloud/AnyFlows/pull/154))

### 升级与兼容

- 本版本新增商户服务上架状态数据库迁移。升级前备份数据库、配置和计费 WAL，首次启动时自动执行迁移。

本版本为社区版 Beta 预发布。

完整变更：[v0.3.0-beta.12...v0.3.0-beta.13](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.12...v0.3.0-beta.13)。

## 0.3.0-beta.12 - 2026-11-24

本版本基于 `v0.3.0-beta.11`，完善插件运行链路、上游 Provider 适配、模型定价和管理页面。

### 新增

- 邮件设置支持按邮件类型配置 HTML 模板、变量和预览，同时保留纯文本正文。([#141](https://github.com/ChuqiCloud/AnyFlows/pull/141))
- 插件异步任务支持进程重启后恢复、取消重试、结果存储隔离、过期清理和最终结算，并补齐多语言 SDK 的状态处理。([#142](https://github.com/ChuqiCloud/AnyFlows/pull/142))
- 管理员可直接输入公开 GitHub 仓库地址安装插件的预构建 Release 包，服务端校验来源、大小和摘要，不执行仓库脚本。([#143](https://github.com/ChuqiCloud/AnyFlows/pull/143))
- Provider 支持配置自动、强制非流式和强制流式三种上游响应模式，Relay 按绑定策略读取上游响应并保持客户端协议。([#144](https://github.com/ChuqiCloud/AnyFlows/pull/144))
- Provider 支持多步会话，可创建线程、轮询结果并在宿主控制下完成请求限制、超时和结果转换。([#145](https://github.com/ChuqiCloud/AnyFlows/pull/145))
- Provider 会话支持通用 WebSocket，包含凭据认证帧、文本和二进制收发、批量收帧及安全关闭流程。([#146](https://github.com/ChuqiCloud/AnyFlows/pull/146))

### 改进

- 插件安装和配置页面改为卡片和表单操作，Provider 渠道绑定可直接填写端点并选择授权范围。([#147](https://github.com/ChuqiCloud/AnyFlows/pull/147))
- 渠道模型管理页面集中模型、分组和保存入口，支持逐个添加、批量粘贴和筛选上游结果，减少重复操作。([#148](https://github.com/ChuqiCloud/AnyFlows/pull/148))
- 模型价格支持按次计费，并可从完整模型目录匹配参考价后逐项应用到本地模型。([模型定价提交](https://github.com/ChuqiCloud/AnyFlows/commit/c48bd8aaf2166f4c87b821bc3526e3cc36c03443))
- 全量接入 LobeHub 厂商和模型目录，补充彩色厂商图标、模型标识和目录导入能力。([LobeHub 目录提交](https://github.com/ChuqiCloud/AnyFlows/commit/c48bd8aaf2166f4c87b821bc3526e3cc36c03443))

### 升级与兼容

- 本版本新增按次模型定价、HTML 邮件模板、插件存储过期索引，以及插件存储二进制 key 排序和大小写规则相关数据库迁移。升级前备份数据库、配置和计费 WAL，首次启动时自动执行迁移。
- Provider 端点、会话和 WebSocket 能力必须由管理员在渠道绑定中明确授权。多节点部署继续从共享制品库恢复同一插件版本，并分别检查节点就绪状态。

本版本为社区版 Beta 预发布。

完整变更：[v0.3.0-beta.11...v0.3.0-beta.12](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.11...v0.3.0-beta.12)。

## 0.3.0-beta.11 - 2026-11-20

本版本基于 `v0.3.0-beta.10`，增加插件安装与集群部署、外部平台账户管理，以及模型级渠道健康评分。

### 新增

- 管理员可直接上传 `.afplugin`，或从 HTTPS 市场索引选择版本安装。自有包可免签名，官方标识由宿主配置的公钥验证。已安装制品通过共享数据库分发，各节点独立上报就绪状态。([#124](https://github.com/ChuqiCloud/AnyFlows/pull/124)、[#125](https://github.com/ChuqiCloud/AnyFlows/pull/125)、[#137](https://github.com/ChuqiCloud/AnyFlows/pull/137)、[#139](https://github.com/ChuqiCloud/AnyFlows/pull/139))
- 插件可接入模型目录、渠道监控、模型映射、商户资料检查和外部账户分析。支持声明式页面、业务事件订阅和带管理员确认的写操作。([#125](https://github.com/ChuqiCloud/AnyFlows/pull/125)、[#127](https://github.com/ChuqiCloud/AnyFlows/pull/127)、[#129](https://github.com/ChuqiCloud/AnyFlows/pull/129)、[#130](https://github.com/ChuqiCloud/AnyFlows/pull/130)、[#134](https://github.com/ChuqiCloud/AnyFlows/pull/134)、[#135](https://github.com/ChuqiCloud/AnyFlows/pull/135))
- Provider 插件支持按渠道、模型和优先级绑定，可参与 Relay 请求构造、响应处理和失败分类。宿主管理凭据绑定、登录回调、刷新、撤销、签名和余额查询。([#138](https://github.com/ChuqiCloud/AnyFlows/pull/138)、[#139](https://github.com/ChuqiCloud/AnyFlows/pull/139))
- 模型 Key 可调用插件路由和异步任务接口。配置模型与分组绑定后，非流式 Responses、JSON 图片生成和 JSON 视频提交也可接入插件任务，支持状态查询、结果文件、报告和额度结算。([#138](https://github.com/ChuqiCloud/AnyFlows/pull/138)、[#139](https://github.com/ChuqiCloud/AnyFlows/pull/139))
- 用户可绑定本人 NewAPI、Sub2API 账户，刷新余额并查看历史快照。外部余额按原平台单位保存，与 AnyFlows 钱包独立。([#121](https://github.com/ChuqiCloud/AnyFlows/pull/121))

### 改进

- 渠道调度参考近期成功率、成功请求延迟和模型级故障范围。瞬时失败会降低候选优先度，仍保留独立的硬熔断。管理员可为同一模型配置可比的上游成本、余额和用量信号。([#119](https://github.com/ChuqiCloud/AnyFlows/pull/119))
- 完善中文插件开发、安装和排错指南，提供可运行示例、协议测试工具，以及 Python、TypeScript、Go 和 Rust SDK。([#131](https://github.com/ChuqiCloud/AnyFlows/pull/131)、[#132](https://github.com/ChuqiCloud/AnyFlows/pull/132)、[#138](https://github.com/ChuqiCloud/AnyFlows/pull/138))

### 修复与安全更新

- 修复插件未修改请求内容时 Relay 仍重新编码 JSON 的问题，保留 Anthropic、Gemini 和 OpenAI 原生请求体的字节。([#139](https://github.com/ChuqiCloud/AnyFlows/pull/139))
- 修复外部账户列表遗漏发行者身份字段导致关联账户无法读取的问题。([#124](https://github.com/ChuqiCloud/AnyFlows/pull/124))
- 更新两套前端的 `hono` 和 `@hono/node-server` 间接依赖。([#119](https://github.com/ChuqiCloud/AnyFlows/pull/119))

### 升级与兼容

- 本版本包含外部账户、插件目录与集群分发、事件投递、写操作和任务状态等数据库迁移。升级前备份数据库、配置及计费 WAL，首次启动时自动执行迁移。([#121](https://github.com/ChuqiCloud/AnyFlows/pull/121)、[#123](https://github.com/ChuqiCloud/AnyFlows/pull/123)、[#125](https://github.com/ChuqiCloud/AnyFlows/pull/125)、[#130](https://github.com/ChuqiCloud/AnyFlows/pull/130)、[#135](https://github.com/ChuqiCloud/AnyFlows/pull/135)、[#136](https://github.com/ChuqiCloud/AnyFlows/pull/136))
- 多节点部署需确保插件与各节点的操作系统、CPU 架构和运行依赖兼容。任务写能力需要管理员明确授权并声明幂等语义。([#125](https://github.com/ChuqiCloud/AnyFlows/pull/125)、[#139](https://github.com/ChuqiCloud/AnyFlows/pull/139))

本版本为社区版 Beta 预发布。

完整变更：[v0.3.0-beta.10...v0.3.0-beta.11](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.10...v0.3.0-beta.11)。

## 0.3.0-beta.10 - 2026-11-12

本版本基于 `v0.3.0-beta.9`，新增商户未定价模型审核流程和独立系统 API 个人访问令牌。

### 新增

- 新增系统 API 个人访问令牌（PAT），与模型调用 Key 分开管理；支持按接口操作授权、本人资源隔离、有效期、IP 白名单、单次展示、审计、限流和应急撤销。([#116](https://github.com/ChuqiCloud/AnyFlows/pull/116))
- 管理员可为获授权的 PAT 开放后台操作权限；普通用户 PAT 仅能管理本人资源。模型调用继续使用模型 Key，PAT 的有效期或撤销不影响已有模型 Key。([#116](https://github.com/ChuqiCloud/AnyFlows/pull/116))
- 商户可将尚未配置价卡的模型保存为草稿并提交审核；管理员补齐模型和定价后再批准发布，未审核或未定价的模型不会进入调度。([#115](https://github.com/ChuqiCloud/AnyFlows/pull/115))

### 安全与兼容

- 提现异步任务首次向外部出款网关提交前重新核验发起人的管理员权限。授权前失权会取消未提交任务并只释放一次预留款；已授权或状态未知的任务保留预留资金继续对账，避免重复打款或错误释放。([#116](https://github.com/ChuqiCloud/AnyFlows/pull/116))
- 新增系统 API 令牌、验证证明、共享限流和访问审计相关数据库迁移；升级前备份数据库、配置和计费 WAL，首次启动时自动执行迁移。([#116](https://github.com/ChuqiCloud/AnyFlows/pull/116))
- PAT 控制操作和登录会话管理仍需交互会话；管理员 PAT 权限按签发时已登记的操作范围展开，不自动继承未来新增接口。([#116](https://github.com/ChuqiCloud/AnyFlows/pull/116))

本版本为社区版 Beta 预发布。

完整变更：[v0.3.0-beta.9...v0.3.0-beta.10](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.9...v0.3.0-beta.10)。

## 0.3.0-beta.9 - 2026-11-11

本版本基于 `v0.3.0-beta.8`，增加上游 Key 级模型管理、额度查询和真实服务状态，补齐渠道主动拨测、商户结算报表及服务关注通知。

### 新增

- 上游 Key 支持独立获取模型、继承渠道规则、模型黑白名单、单模型启停和批量管理；实际调用同时受渠道模型范围和 Key 规则约束。([#108](https://github.com/ChuqiCloud/AnyFlows/pull/108))
- 统一上游额度查询入口，支持 Codex 官方用量窗口以及 New API、One API、Sub2API 查询；区分 Key 配额与账户共享余额，提供后台刷新、低额度提醒和可选的耗尽暂停。([#108](https://github.com/ChuqiCloud/AnyFlows/pull/108))
- 增加共享池和商户删除入口；分组删除时可选择替代分组，迁移关联用户和默认设置，并撤销原分组直接绑定的 Key。([#107](https://github.com/ChuqiCloud/AnyFlows/pull/107))
- 增加真实公开状态页，展示脱敏的请求聚合状态、成功率、平均耗时和近 24 小时请求趋势；样本不足时显示未知，可用率低于 95% 时标记性能下降。([#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))
- 管理员可配置启用渠道的主动拨测，设置模型、间隔和每日拨测次数预算；故障与恢复事件支持持续窗口、去重和通知。([#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))
- Key 签发后提供 cURL、Python 和 JavaScript 接入示例，模型体验增加常见错误诊断及对应修复入口。([#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))
- 商户可按 UTC 时间范围查看日、月结算报表，核对服务与模型维度的收入、佣金和退款，并导出 CSV。([#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))
- 用户可关注公开商户服务，接收已生效的价格、维护、暂停和恢复通知；重复事件不会重复发送，草稿变化不触发通知。([#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))

### 改进

- 商户公开模型池支持按模型厂商多选筛选，显示厂商 Logo 和模型数量，并在服务、模型详情及分享链接中保留厂商信息。([#112](https://github.com/ChuqiCloud/AnyFlows/pull/112))
- 客户端档案的身份请求头支持自由输入字段名，保留预设选项，阻止重复添加，并改善移动端折行。([#111](https://github.com/ChuqiCloud/AnyFlows/pull/111))
- 调整模型目录的状态和协议徽章布局，统一部分管理表单的编辑组件。([#110](https://github.com/ChuqiCloud/AnyFlows/pull/110))

### 修复

- 修复商户池、申请、服务、路由及出款表单的校验和提交问题，支持介绍换行、字段错误提示和失败后保留可重试草稿。([#106](https://github.com/ChuqiCloud/AnyFlows/pull/106))
- 修复模型体验使用无效 API Key 时误清除管理会话的问题，保留会话并展示 Key 错误诊断。([#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))
- 修复非阻断维护窗口结束后遗漏服务关注通知的问题。([#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))

### 升级与兼容

- 本版本包含商户资源删除、Key 模型能力、上游额度、服务关注、结算报表和主动拨测相关数据库迁移；升级前备份数据库、配置和计费 WAL，首次启动时自动执行迁移。([#107](https://github.com/ChuqiCloud/AnyFlows/pull/107)、[#108](https://github.com/ChuqiCloud/AnyFlows/pull/108)、[#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))
- 已有 Key 默认继承渠道规则；显式空白名单表示禁止全部模型，模型名单按最终上游名称精确匹配并区分大小写。([#108](https://github.com/ChuqiCloud/AnyFlows/pull/108))
- 上游额度后台刷新和耗尽暂停需配置后启用，查询失败、未知或陈旧结果不会被当作零余额停用 Key；上游额度不改变本站钱包与计费。([#108](https://github.com/ChuqiCloud/AnyFlows/pull/108))
- 主动拨测及目标规则默认关闭，管理员配置后启用；拨测可能产生上游调用消耗，并受每日次数预算约束。([#113](https://github.com/ChuqiCloud/AnyFlows/pull/113))
- 有未清资金、提现或在途任务的商户无法删除；删除资源后保留历史账务和已受理视频任务的绑定信息。([#107](https://github.com/ChuqiCloud/AnyFlows/pull/107))

本版本为社区版 Beta 预发布。

完整变更：[v0.3.0-beta.8...v0.3.0-beta.9](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.8...v0.3.0-beta.9)。

## 0.3.0-beta.8 - 2026-11-09

本版本基于 `v0.3.0-beta.7`，增加实名认证准入和商户共享池，完善 OAuth 邀请奖励、发行包说明及商户市场体验。

### 新增

- 管理员可分别配置完成实名认证后才能充值、完成实名认证后才能调用 API；个人或企业认证通过均可满足准入条件。([#97](https://github.com/ChuqiCloud/AnyFlows/pull/97))
- OAuth 首次创建账号时可绑定有效邀请码，并自动发放邀请双方奖励；已有账号登录不会重复建立邀请关系或重复奖励。([#99](https://github.com/ChuqiCloud/AnyFlows/pull/99))
- 增加审核制商户共享池和商户工作台；用户可按价格、稳定性、顺序、轮询或权重创建商户路由 Key，并指定或排除商户。([#102](https://github.com/ChuqiCloud/AnyFlows/pull/102))
- 商户供给扩展到视觉、图像、音频和异步视频；支持统一模型基准价、商户倍率、成功请求分账及可配置的通用 HTTPS 出款网关。([#103](https://github.com/ChuqiCloud/AnyFlows/pull/103))

### 改进

- 发行包改为只内置 web-next；Classic 源码保留，外部模板和后端 API 行为不变。([#98](https://github.com/ChuqiCloud/AnyFlows/pull/98))
- README 和部署指南列出 Linux、Windows、macOS 的 amd64 与 arm64 发行包，并补充 Linux ARM64 包名示例。([#100](https://github.com/ChuqiCloud/AnyFlows/pull/100))
- Codex OAuth 额度面板展开时每分钟刷新，浏览器后台暂停刷新，并提供手动刷新入口。([#101](https://github.com/ChuqiCloud/AnyFlows/pull/101))
- 商户市场调整筛选、搜索和信息层级，常驻显示服务简介、报价及状态信息，并改善移动端横向滚动和明暗主题。([#104](https://github.com/ChuqiCloud/AnyFlows/pull/104))

### 安全更新

- 抑制商户池鉴权附加查询的 SQL 日志，避免关联标识进入认证日志。([#103](https://github.com/ChuqiCloud/AnyFlows/pull/103))

### 升级与兼容

- 本版本包含实名认证准入、商户供给、路由、分账、出款和异步任务相关数据库迁移；升级前备份数据库、配置和计费 WAL，首次启动时自动执行迁移。([#97](https://github.com/ChuqiCloud/AnyFlows/pull/97)、[#102](https://github.com/ChuqiCloud/AnyFlows/pull/102)、[#103](https://github.com/ChuqiCloud/AnyFlows/pull/103))
- 实名准入开关升级后默认关闭；自动出款需管理员配置 HTTPS 网关并显式启用，未配置时保留人工提现流程。([#97](https://github.com/ChuqiCloud/AnyFlows/pull/97)、[#103](https://github.com/ChuqiCloud/AnyFlows/pull/103))

本版本为社区版 Beta 预发布。

完整变更：[v0.3.0-beta.7...v0.3.0-beta.8](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.7...v0.3.0-beta.8)。

## 0.3.0-beta.7 - 2026-11-07

本版本基于 `v0.3.0-beta.6`，增加个人智能路由和管理员账号安全管理，完善分组授权与计费倍率，修复 Relay 安全拦截、支付回跳和认证流程。

### 新增

- 用户可从自身获授权分组创建个人智能路由组，支持价格优先、稳定优先、固定顺序、轮询和加权策略，并为路由组签发个人 Key；管理入口位于 web-next。([#94](https://github.com/ChuqiCloud/AnyFlows/pull/94))
- 分组 Key 签发策略支持按用户默认分组授权，并支持按来源组和模型覆盖计费倍率。([#91](https://github.com/ChuqiCloud/AnyFlows/pull/91))
- 管理员可查看用户二次验证状态和 Passkey 目录、停用 TOTP、撤销指定 Passkey，相关安全操作同时使目标用户现有会话失效。([#90](https://github.com/ChuqiCloud/AnyFlows/pull/90))

### 改进

- TOTP 采用两阶段绑定：生成二维码后须输入认证器验证码确认，确认成功后才启用二次验证并展示一次性备用码；补充绑定有效期、绑定时间和最近验证时间。([#89](https://github.com/ChuqiCloud/AnyFlows/pull/89))
- 个人智能路由支持限制尝试分组数和计费倍率，组内账号并发已满时可切换备用分组；用户级并发限制仍终止请求。([#94](https://github.com/ChuqiCloud/AnyFlows/pull/94)、[#95](https://github.com/ChuqiCloud/AnyFlows/pull/95))

### 修复

- 修复 Gemini 合法安全拦截被误判为无效响应的问题，保留非流式响应中的安全反馈，并避免竞速模式将不可重试错误交由其他候选成功响应掩盖。([#93](https://github.com/ChuqiCloud/AnyFlows/pull/93)、[#95](https://github.com/ChuqiCloud/AnyFlows/pull/95))
- 修复订阅与个人充值回跳串扰、易支付回跳路径和过期响应覆盖当前充值尝试的问题；统一 web-next 支付回跳的部署路径前缀，并补齐首次创建订阅订单失败后的错误和重试入口。([#93](https://github.com/ChuqiCloud/AnyFlows/pull/93)、[#95](https://github.com/ChuqiCloud/AnyFlows/pull/95))
- 修复模型体验底部输入区布局和取消流响应处理，避免输入区错位及取消后的未处理错误。([#92](https://github.com/ChuqiCloud/AnyFlows/pull/92))
- 修复倍率模型名编辑时输入框失去焦点的问题。([#93](https://github.com/ChuqiCloud/AnyFlows/pull/93))
- 修复认证补材料与支付宝授权过期后无法重新进入表单的问题，沿用待处理记录的认证类型和方式，并确保分步表单只在明确提交后发起申请。([#95](https://github.com/ChuqiCloud/AnyFlows/pull/95))

### 安全更新

- 更新两套前端的 `follow-redirects` 和 `minimatch` 依赖版本。([#90](https://github.com/ChuqiCloud/AnyFlows/pull/90)、[#91](https://github.com/ChuqiCloud/AnyFlows/pull/91))

### 升级与兼容

- 本版本包含 TOTP 待绑定、分组授权与倍率覆盖、个人智能路由相关数据库迁移；升级前备份数据库、配置和计费 WAL，首次启动时自动执行迁移。([#89](https://github.com/ChuqiCloud/AnyFlows/pull/89)、[#91](https://github.com/ChuqiCloud/AnyFlows/pull/91)、[#94](https://github.com/ChuqiCloud/AnyFlows/pull/94))
- 已有 TOTP 配置和单分组 Key 保持兼容；Classic 前端继续随发行包提供，个人智能路由的管理入口位于 web-next。([#89](https://github.com/ChuqiCloud/AnyFlows/pull/89)、[#94](https://github.com/ChuqiCloud/AnyFlows/pull/94))
- Stripe 回跳须携带流程与订单关联信息，并匹配当前浏览器会话中的支付尝试；缺少关联信息的旧回跳不会自动恢复支付。([#93](https://github.com/ChuqiCloud/AnyFlows/pull/93))

本版本为社区版 Beta 预发布。

完整变更：[v0.3.0-beta.6...v0.3.0-beta.7](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.6...v0.3.0-beta.7)。

## 0.3.0-beta.6 - 2026-10-30

本版本基于 `v0.3.0-beta.5`，完善分组授权、模型计费策略、调用观测和双前端控制台体验，用于新一轮社区测试与部署验收。

### 新增

- 支持用户创建个人 Key 时自主选择可用授权分组，并保留默认分组、固定分组和分组撤权边界。
- 增加分组模型访问策略、模型分时倍率和峰值时段配置，支持为特殊模型设置更高优先级的计费规则。
- 补充生图历史元数据和 URL 图片兼容处理，完善图片记录与 OpenAPI 契约。

### 改进

- web-next 控制台统一 HeroUI 组件与中英文文案，重排分组导航、账户认证、客户端档案、调用日志和生图广场页面。
- 调用日志支持失败记录过滤、时间范围、主体维度、RPM/TPM 汇总和更细的请求详情展示。
- 关于页面和在线更新面板优化双主题展示，更新说明支持展开与收起。

### 修复

- 修复不存在或已禁用模型仍进入调用日志和可通率统计的问题，并修正管理员模型目录可见性。
- 修正双前端一致性检查边界，页面和功能实现可按主题独立演进，共享接口契约仍保持同步。
- 修复 web-next 依赖审计中的 `decode-uri-component` 安全告警。

### 升级与兼容

- 本版本包含分组授权、模型策略和图片历史相关数据库及 OpenAPI 变更，升级前请备份数据库、配置和计费 WAL。
- 本版本为社区版 Beta 预发布，用于测试和部署验收。

完整变更：[v0.3.0-beta.5...v0.3.0-beta.6](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.5...v0.3.0-beta.6)。

## 0.3.0-beta.5 - 2026-10-29

本版本基于 `v0.3.0-beta.4`，增加 OpenAI Images 生图与修图能力和独立的生图广场工作台，默认采用 web-next 新主题，并完善公开首页与控制台导航。

### 新增

- 增加 OpenAI Images 文生图与图片编辑接口，支持模型、尺寸、质量、数量、原图和蒙版等参数。
- 增加生图广场工作台，支持文生图、图片编辑、模型筛选、结果查看、下载和继续编辑。([#78](https://github.com/ChuqiCloud/AnyFlows/pull/78))

### 改进

- 新安装实例默认使用 web-next 主题；已有实例保留当前前端选择。([#78](https://github.com/ChuqiCloud/AnyFlows/pull/78))
- 完善公开首页在移动端的布局，并将 web-next 的首页和控制台导航按分组结构统一。([#76](https://github.com/ChuqiCloud/AnyFlows/pull/76))

### 修复

- 修复已存在用户的数据库在启动时读取首次安装状态失败的问题，避免启动过程被错误的安装状态查询中断。
- 修复 deepmerge 原型污染风险，覆盖 CommonJS 与 UMD 发行入口。

### 升级与兼容

- 新安装会在完成初始化前写入 web-next 默认主题；已完成初始化的实例不会被改写。
- OpenAI Images 功能需要配置可用的图片模型和对应渠道权限。

本版本为社区版 Beta 预发布。

完整变更：[v0.3.0-beta.4...v0.3.0-beta.5](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.4...v0.3.0-beta.5)。

## 0.3.0-beta.4 - 2026-10-25

本版本基于 `v0.3.0-beta.3`，增加启动器托管、在线更新、Anthropic 原生上下文压缩和关于页面，完善四种协议的摘要回放、失败调用日志与部署说明。发布包增加 Linux、Windows、macOS 的 amd64 与 arm64 原生包，包含 Classic、Next 两套内置前端、启动器和 SHA-256 校验文件。

### 新增

- 发布包默认包含独立启动器，负责拉起主程序、传递停止信号和更新后自动重启；支持服务管理器或宝塔等面板启动，并保留直接运行主程序的方式。([#65](https://github.com/ChuqiCloud/AnyFlows/pull/65))
- 增加当前节点的版本检测与在线安装，按操作系统、架构和 libc 匹配发行包，校验版本、文件大小与 SHA-256 后替换主程序。二进制部署默认启用在线安装，可通过配置关闭。([#65](https://github.com/ChuqiCloud/AnyFlows/pull/65))
- 增加 Anthropic Messages 原生压缩与上下文编辑支持，保留压缩块、摘要、签名、扩展字段和流式事件，合并传递客户端与渠道的 beta 参数。([#66](https://github.com/ChuqiCloud/AnyFlows/pull/66))
- 增加独立的“关于 AnyFlows”页面，展示公司信息、合作伙伴、当前系统版本与更新入口，站点设置不再放置更新面板。([#67](https://github.com/ChuqiCloud/AnyFlows/pull/67))

### 优化

- 完善 OpenAI Chat、OpenAI Responses、Anthropic Messages 与 Gemini GenerateContent 之间的普通文本摘要回放，覆盖四种入口到四种上游的 16 个方向；补齐 Responses 原生压缩参数与状态转发。([#66](https://github.com/ChuqiCloud/AnyFlows/pull/66))
- 启动器继承服务管理器或面板注入的环境变量和日志管道，支持工作目录 `.env` 与显式环境文件；同名外部环境变量优先。([#65](https://github.com/ChuqiCloud/AnyFlows/pull/65))
- 失败调用日志增加详情抽屉，支持查看完整错误、请求人及关联调试追踪，改善长错误内容的展示。([#62](https://github.com/ChuqiCloud/AnyFlows/pull/62))
- 整理二进制安装、Docker Compose、多节点部署、配置和升级文档，补充合作伙伴与社区赞助信息。([#61](https://github.com/ChuqiCloud/AnyFlows/pull/61)、[#63](https://github.com/ChuqiCloud/AnyFlows/pull/63)、[#64](https://github.com/ChuqiCloud/AnyFlows/pull/64))

### 修复

- 修复仅返回原生压缩状态时被误判为无有效输出而返回 503，以及流式结束后的纯 SSE 注释心跳触发协议错误的问题。([#66](https://github.com/ChuqiCloud/AnyFlows/pull/66))
- 修复流式响应返回 EOF 时计费回调尚未完成的竞态，避免紧接着停机导致用量记录丢失；压缩迭代计入内部结算，普通消息迭代不重复累计。([#66](https://github.com/ChuqiCloud/AnyFlows/pull/66))
- 修复构建环境中的 Cargo 变量干扰运行配置，以及环境文件变量名的跨平台兼容问题。([#65](https://github.com/ChuqiCloud/AnyFlows/pull/65))
- Linux 发行构建固定使用 Debian Bookworm，避免构建节点升级导致发布包要求更高版本的 glibc。

### 安全更新

- JWT 签名与验签改用 AWS-LC 后端，修复原加密依赖的安全审计问题。([#63](https://github.com/ChuqiCloud/AnyFlows/pull/63))

### 升级与兼容

- 升级前备份数据库、配置和计费 WAL。在线安装只更新当前节点，多节点部署应逐台处理；程序回退不会降级数据库。
- 启动器托管模式在更新后自动重启主程序；裸启动模式安装完成后需通过原有服务管理器重启。启动器本身需停止服务后手动更新，容器部署通过更换镜像标签升级。
- Responses 不透明压缩状态和 Anthropic 原生压缩块仅适用于对应协议，且上游需支持相应能力。跨协议继续对话时，由客户端明确使用普通文本摘要。
- Linux glibc 包要求 glibc 2.36 或更新版本及 OpenSSL 3；macOS 包要求 macOS 15 或更新版本。未提供对应平台安装包时，请按部署文档手动升级。
- 本版本为社区版 Beta 预发布，用于测试和部署验收。

完整变更：[v0.3.0-beta.3...v0.3.0-beta.4](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.3...v0.3.0-beta.4)。

## 0.3.0-beta.3 - 2026-10-24

本版本基于 `v0.3.0-beta.2`，增加渠道级路由绑定、凭据批量管理和构建版本查询，完善四类对话协议与 Agent 连续对话兼容，修复渠道竞速、流式等待及智能路由问题。

### 新增

- 智能路由支持绑定整个渠道或指定 Key。渠道绑定自动纳入可用凭据，保留原有指定 Key 绑定、优先级、权重和调度统计。([#53](https://github.com/ChuqiCloud/AnyFlows/pull/53))
- 渠道 Key 调度支持按优先级和权重、同优先级轮询、固定顺序失败回退三种策略，Classic 与 Next 两套前端均可配置。([#53](https://github.com/ChuqiCloud/AnyFlows/pull/53))
- 凭据管理支持逐行 Key、JSON、JSONL 和文件批量导入，以及批量删除、状态筛选、健康降权和冷却状态查看。([#53](https://github.com/ChuqiCloud/AnyFlows/pull/53))
- 增加公开构建版本接口 `GET /api/version` 和 `/version` 别名，返回版本号、源码提交与 UTC 构建时间，便于核对实际部署版本。([#56](https://github.com/ChuqiCloud/AnyFlows/pull/56))

### 优化

- 统一 OpenAI Chat、OpenAI Responses、Anthropic Messages 与 Gemini GenerateContent 的请求转换和路由校验，完善四种入口与四种上游之间的 16 个转换方向，以及流式、非流式响应。([#53](https://github.com/ChuqiCloud/AnyFlows/pull/53)、[#58](https://github.com/ChuqiCloud/AnyFlows/pull/58))
- 兼容常见 Agent 和 SDK 的可选空值、字符串数值、字段别名、旧式 functions、结构化工具结果和完整助手历史回放；同协议转发保留上游扩展字段。([#53](https://github.com/ChuqiCloud/AnyFlows/pull/53)、[#55](https://github.com/ChuqiCloud/AnyFlows/pull/55)、[#58](https://github.com/ChuqiCloud/AnyFlows/pull/58))
- 渠道竞速以首个有效模型输出确定获胜请求，失败的 Key 立即补位；完善流式完成、失败和客户端取消时的健康反馈，避免误判 Key 状态。([#53](https://github.com/ChuqiCloud/AnyFlows/pull/53)、[#54](https://github.com/ChuqiCloud/AnyFlows/pull/54))
- 流式请求在调度、重试和等待上游输出期间定期发送 SSE 保活，减少长时间等待被入口代理中断的问题。([#54](https://github.com/ChuqiCloud/AnyFlows/pull/54))

### 修复

- 修复编辑已有智能路由返回 500，以及不兼容的首个分组或智能规则阻断后续可用路由的问题。([#54](https://github.com/ChuqiCloud/AnyFlows/pull/54)、[#57](https://github.com/ChuqiCloud/AnyFlows/pull/57))
- 修复 OpenAI Chat 完整和流式响应丢失 `logprobs` 明细，兼容工具调用可选索引、空值占位及新增的 `service_tier` 名称。([#51](https://github.com/ChuqiCloud/AnyFlows/pull/51))
- 修复 Responses 明文推理摘要、工具调用 item 历史和结果续传被错误拒绝，以及可选加密输出偏好影响跨协议路由的问题。([#55](https://github.com/ChuqiCloud/AnyFlows/pull/55)、[#56](https://github.com/ChuqiCloud/AnyFlows/pull/56)、[#57](https://github.com/ChuqiCloud/AnyFlows/pull/57))
- 修复 Anthropic 思考内容、签名和缓存提示在请求重建时丢失，以及 Gemini 缺少工具调用 ID 时无法关联后续结果的问题。([#55](https://github.com/ChuqiCloud/AnyFlows/pull/55))
- 修复连续对话中结构化工具结果、推理签名和工具调用签名的预扣估算与回退计量，保留签名来源协议，避免错误地跨协议回放。([#57](https://github.com/ChuqiCloud/AnyFlows/pull/57))
- 修复交错工具事件、Responses 工具参数完成事件和无输出终态事件的处理，避免工具续答丢失或流式结束后继续读取已释放的上游响应。([#53](https://github.com/ChuqiCloud/AnyFlows/pull/53)、[#58](https://github.com/ChuqiCloud/AnyFlows/pull/58))

### 安全更新

- Tokio 更新至 1.53.3，修复依赖安全公告涉及的问题。([#58](https://github.com/ChuqiCloud/AnyFlows/pull/58))
- 更新两套前端的 Vite、Zod 4.x、DOMPurify、proxy-addr、Undici 和 source-map-js，修复首批依赖安全告警涉及的版本；保留工具链需要的 Zod 3.x。([#59](https://github.com/ChuqiCloud/AnyFlows/pull/59))

### 升级与兼容

- 新增渠道级路由绑定迁移。升级前备份数据库、配置和计费 WAL，首次启动时执行数据库迁移；回退数据库迁移前须先移除渠道级路由绑定。
- Responses 沿用完整历史回放与 `store:false` 的无状态转发方式；已有服务器会话 ID 不能直接跨渠道续接。
- 同协议转发保留供应商签名；跨协议转换保留可表达的文本、推理和工具关联，不伪造目标供应商签名或工具执行结果。
- 本版本为社区版 Beta 预发布，用于测试和部署验收。

完整变更：[v0.3.0-beta.2...v0.3.0-beta.3](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.2...v0.3.0-beta.3)。

## 0.3.0-beta.2 - 2026-10-21

本版本基于 `v0.3.0-beta.1`，增加代理池、NVIDIA NIM 和 OpenCode 接入，完善渠道执行策略与分时计费。发布包包含 Linux amd64 二进制、Classic 与 Next 两套内置前端、systemd 安装脚本和 SHA-256 校验文件。

### 新增

- 自定义代理池：支持粘贴文本、TXT/CSV/JSON 文件和 GET 订阅，识别 HTTP/HTTPS、SOCKS5/SOCKS5H、认证信息、IPv6 与混合备注；支持自定义同步间隔、节点测活、健康筛选、凭据/渠道/全局绑定，以及批量删除和清理。([#43](https://github.com/ChuqiCloud/AnyFlows/pull/43))
- NVIDIA NIM 内置渠道：支持官方托管接口与自建 NIM 地址、API Key、模型发现、凭据探活、流式与非流式 Chat Completions。([#44](https://github.com/ChuqiCloud/AnyFlows/pull/44))
- OpenCode 专用渠道：支持 Inference v1、Zen v1、公开访问凭据、流式响应聚合及工具兼容中继。([#35](https://github.com/ChuqiCloud/AnyFlows/pull/35)、[#37](https://github.com/ChuqiCloud/AnyFlows/pull/37)、[#40](https://github.com/ChuqiCloud/AnyFlows/pull/40))
- 客户端档案管理：支持不可变修订、渠道绑定、历史修订回滚与引用保护，两套前端均提供管理入口。([#34](https://github.com/ChuqiCloud/AnyFlows/pull/34)、[#36](https://github.com/ChuqiCloud/AnyFlows/pull/36))
- 渠道上游执行策略：可配置并发竞速、重试次数和退避间隔；渠道设置优先，未配置时继承全局默认值。([#46](https://github.com/ChuqiCloud/AnyFlows/pull/46))
- 分组分时计费：支持每周固定日期、多个时间段、固定 UTC 偏移时区、跨午夜和全天规则；可对分组全部模型或指定模型设置加价、折扣及零倍率，并校验重叠时段。([#49](https://github.com/ChuqiCloud/AnyFlows/pull/49))

### 改进

- 完善 OpenAI Chat、OpenAI Responses、Anthropic Messages 和 Gemini GenerateContent 之间的双向对话转换，保留工具调用关联、推理内容和用量信息，兼容第三方重复角色、结束标记及占位字段。([#34](https://github.com/ChuqiCloud/AnyFlows/pull/34)、[#42](https://github.com/ChuqiCloud/AnyFlows/pull/42))
- 工具兼容中继增加可逆工具名映射、双轮调用、隐藏调用隔离与预算约束，保留 OpenCode 工具定义的版本和许可信息。([#38](https://github.com/ChuqiCloud/AnyFlows/pull/38)、[#39](https://github.com/ChuqiCloud/AnyFlows/pull/39)、[#40](https://github.com/ChuqiCloud/AnyFlows/pull/40))
- 统一渠道能力目录与适配器装配；渠道配置、探活、模型发现、调度及两套前端共享能力定义，减少新增渠道时的重复维护。([#49](https://github.com/ChuqiCloud/AnyFlows/pull/49))

### 修复

- 修复 DeepSeek 工具对话中 `reasoning_content` / `reasoning` 历史内容丢失，以及渠道执行策略表单显示翻译键的问题。([#49](https://github.com/ChuqiCloud/AnyFlows/pull/49))
- 修复 OpenCode 非调试模式下错误摘要及响应记录缺失，补充第三方 Chat 响应的缓存、推理和用量兼容。([#42](https://github.com/ChuqiCloud/AnyFlows/pull/42))
- 修复新增迁移、峰值计费字段和代理池后台任务引起的回归基线问题；更新 TLS 证书校验依赖与根证书数据，移除已失效的公告忽略规则。([#43](https://github.com/ChuqiCloud/AnyFlows/pull/43)、[#49](https://github.com/ChuqiCloud/AnyFlows/pull/49))

### CI 与仓库同步

- 同步公共 PR 标题、说明和评论，移除可见来源尾注，首次同步提交沿用 PR 标题，并修复合并后重复触发讨论同步的问题。([#41](https://github.com/ChuqiCloud/AnyFlows/pull/41)、[#45](https://github.com/ChuqiCloud/AnyFlows/pull/45)、[#47](https://github.com/ChuqiCloud/AnyFlows/pull/47)、[#48](https://github.com/ChuqiCloud/AnyFlows/pull/48))
- 修复 GitHub Action 引用与 Playwright 安装兼容，精简历史专项自动检查，并完善数据库迁移检查。([#41](https://github.com/ChuqiCloud/AnyFlows/pull/41)、[#45](https://github.com/ChuqiCloud/AnyFlows/pull/45)、[#49](https://github.com/ChuqiCloud/AnyFlows/pull/49))

### 升级与兼容

- 新增客户端档案、OpenCode 公开档案、代理池及分组分时计费迁移。升级前备份数据库、配置和计费 WAL，首次启动时执行数据库迁移。
- 旧峰值计费配置继续兼容；显式保存空的分时规则列表会关闭旧峰值规则。
- 并发竞速会同时发起多个上游请求，可能增加上游用量；默认值与渠道覆盖值应按实际额度配置。
- OpenCode 免费模型仍受上游访问策略约束。NVIDIA 渠道的工具、多模态和推理能力以对应上游模型为准。
- 本版本为社区版 Beta 预发布，用于测试和部署验收。

完整变更：[v0.3.0-beta.1...v0.3.0-beta.2](https://github.com/ChuqiCloud/AnyFlows/compare/v0.3.0-beta.1...v0.3.0-beta.2)。

## 0.3.0-beta.1 - 2026-10-18

这是 AnyFlows 社区版的首个 Beta 版本，可独立部署。

### 发布内容

- 提供 Classic 与 Next 两套内置管理前端，以及 OpenAI 兼容的 Chat、Responses 和模型列表接口。
- 提供渠道、模型、密钥池、账号池、用量、额度、调用日志和运行状态管理。
- 支持 SQLite 单机部署，并提供 PostgreSQL、MySQL、Redis 和多节点部署配置。
- 发布包包含 Linux amd64 二进制、内嵌前端、systemd 安装脚本和 SHA-256 校验文件。

### 兼容说明

- 本版本沿用 `0.2.0` 版本线的数据库迁移历史，升级前请备份数据库、配置和计费 WAL。
- Beta 版本用于部署验收，生产环境请先完成备份和回滚演练。
