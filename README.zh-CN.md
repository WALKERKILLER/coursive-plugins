<a id="readme-top"></a>

<div align="right">
<a href="README.md">English</a> | <strong>简体中文</strong>
</div>

<div align="center">

<h1>Coursive Plugins</h1>

<p><strong><a href="https://github.com/WALKERKILLER/Coursive">Coursive</a> 的插件索引、镜像列表和官方插件</strong><br />
<sub>Coursive 从这里的签名索引安装插件，并通过列表中最快的镜像下载</sub></p>

<p>
<a href="https://github.com/WALKERKILLER/coursive-plugins/stargazers"><img height="22" src="https://m3-markdown-badges.vercel.app/stars/3/3/WALKERKILLER/coursive-plugins" alt="Stars" /></a>
&nbsp;
<a href="https://go.dev"><img height="22" src="https://ziadoua.github.io/m3-Markdown-Badges/badges/Go/go3.svg" alt="Go" /></a>
&nbsp;
<a href="https://nodejs.org"><img height="22" src="https://ziadoua.github.io/m3-Markdown-Badges/badges/NodeJS/nodejs3.svg" alt="Node.js" /></a>
&nbsp;
<a href="index.json"><img height="22" src="https://ziadoua.github.io/m3-Markdown-Badges/badges/JSON/json3.svg" alt="JSON" /></a>
&nbsp;
<a href="LICENSE"><img height="22" src="https://ziadoua.github.io/m3-Markdown-Badges/badges/LicenceMIT/licencemit3.svg" alt="MIT" /></a>
</p>

<p>
<img height="22" src="https://ziadoua.github.io/m3-Markdown-Badges/badges/Linux/linux3.svg" alt="Linux" />
&nbsp;
<img height="22" src="https://ziadoua.github.io/m3-Markdown-Badges/badges/Windows/windows3.svg" alt="Windows" />
&nbsp;
<img height="22" src="https://ziadoua.github.io/m3-Markdown-Badges/badges/macOS/macos3.svg" alt="macOS" />
</p>

<p>
<sub><em>阅读<a href="https://github.com/WALKERKILLER/Coursive/blob/main/docs/specs/0025-plugin-marketplace.md">插件市场契约</a> · 基于<a href="https://github.com/WALKERKILLER/Coursive/blob/main/docs/specs/0024-source-provider-plugins.md">来源插件契约</a>开发 · 参考 <a href="https://github.com/WALKERKILLER/Coursive/blob/main/docs/plugin-v3-guide.md">v3 指南</a> · 查看 <a href="https://github.com/WALKERKILLER/coursive-plugins/actions/workflows/ci.yml">CI</a></em></sub>
</p>
<br />

</div>

> Coursive 从 [`index`](https://github.com/WALKERKILLER/coursive-plugins/tree/index) 分支读取签名索引。每次合并到 `main` 后，发布工作流会发布官方插件的新版本，重新生成索引并签名。

## 仓库内容

- **[index.json](index.json)**：提交到插件市场的第三方插件，包括版本、各平台的安装包、大小和 SHA-256 哈希。发布工作流会加入官方插件，用 [minisign.pub](minisign.pub) 对应的 Ed25519 密钥签名，再发布到 `index` 分支；Coursive 验证签名后才信任索引。
- **[mirrors.json](mirrors.json)**：Coursive 可以使用的 GitHub 镜像。Coursive 会测速并选择最快的镜像。镜像只负责传输，每次下载都会对照签名索引校验。
- **[plugins/](plugins/)**：官方插件的源代码，每个版本以 `<id>-v<version>` 发布。
- **[sdk/provider](sdk/provider)**：来源插件实现提供者协议所用的 Go SDK。
- **[templates/](templates/)**：助手插件和来源插件的起步模板。
- **[scripts/validate.mjs](scripts/validate.mjs)**：CI 对每次变更运行的检查。
- **[scripts/check-manifests.mjs](scripts/check-manifests.mjs)**：按 Coursive 的 [v3 清单规则](https://github.com/WALKERKILLER/Coursive/blob/main/docs/plugin-v3-guide.md)和守护进程的来源市场检查官方插件与模板的清单。
- **[scripts/publish.mjs](scripts/publish.mjs)**：生成并签名对外发布的索引，由发布工作流运行。
- **[scripts/pack-sources.mjs](scripts/pack-sources.mjs)**：把来源插件打包成本地索引，用于发布前测试（见 [plugins/README.md](plugins/README.md)）。

## 插件类型

插件是一个软件包，它的 `package.json` 中带有 `coursive` 清单。一个插件可以同时提供多种功能：

- **助手工具和技能**：作为 Pi 扩展运行在 Coursive 的助手宿主中，模型通过 `find_tools` 加载插件的工具。
- **页面、导航和插槽**：插件在应用里的页面、打开页面的入口，以及放进应用插槽的内容。
- **操作**：应用里调用插件的按钮，经由类型化的桥接执行，受插件声明的权限约束。
- **服务**：插件提供或依赖的能力，由 Coursive 在插件之间解析。
- **来源**：一个原生的提供程序，负责登录外部课程平台、列出课程和课时、解析媒体地址。凭据由 Coursive 的守护进程保存，下载也由守护进程完成。

## 镜像

| 镜像 | 原始文件 | Release | 源码包 |
| --- | --- | --- | --- |
| GitHub（直连） | ✓ | ✓ | ✓ |
| gh-proxy.com | ✓ | ✓ | ✓ |
| ghfast.top | ✓ | ✓ | ✓ |
| jsDelivr | ✓ | | |
| gh.llkk.cc | ✓ | ✓ | ✓ |
| ghproxy.net | ✓ | | ✓ |

公共镜像随时可能失效。上表的最后检查日期见 `mirrors.json`。发现镜像失效或行为异常，请使用 **Mirror report** 表单报告。不要通过镜像发送令牌或私有地址。

## 发布插件

1. 从 [templates/](templates/) 中的模板开始，在你自己的仓库中开发。
2. 发布一个 GitHub Release，标签与插件版本一致，并上传安装包（一个 `.tgz`；来源插件则每个平台一个）。
3. 提交 Pull Request，在 `index.json` 中加入你的条目。完整的检查清单见 [CONTRIBUTING.md](CONTRIBUTING.md)。

CI 会下载每个新安装包，并核对大小和哈希。维护者审查代码和所申请的权限后才会合并。

## 本地校验

```sh
node scripts/validate.mjs              # 检查格式和规则
node scripts/validate.mjs --artifacts  # 同时下载并校验每个安装包
node scripts/check-manifests.mjs --rules ../Coursive  # 对照 Coursive 检出检查清单
```

在自己仓库开发的插件，用 Coursive 的校验器检查清单：`node <Coursive>/agent/scripts/validate-plugin.mjs <插件目录> --files --host 3.0.0`。

## 参与贡献

请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 和 [AGENTS.md](AGENTS.md)；人类贡献者和 AI 贡献者遵循同样的规则。

## 社区

**反馈**：

- 在 [Issues](https://github.com/WALKERKILLER/coursive-plugins/issues/new/choose) 用 **Plugin problem** 表单报告索引中插件的问题，用 **Mirror report** 表单报告失效或异常的镜像。
- 索引、镜像列表或官方插件中的安全漏洞，请按 [SECURITY.md](SECURITY.md) 私下报告。

**技术栈**：

- 提供者 SDK 和来源插件使用 [Go](https://go.dev)，索引脚本使用 [Node.js](https://nodejs.org)。

索引、脚本和官方插件以 [MIT 许可证](LICENSE)发布。索引中的第三方插件沿用各自的许可证。

---

<div align="right">
<a href="#readme-top">↑ 回到顶部</a>
</div>
