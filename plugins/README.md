# Official plugins

Each official plugin lives in its own directory here, named by its plugin id, and is released from this repository with the tag `<id>-v<version>`. The plugins bundled with the Coursive assistant move here as the Coursive code migrates.

| Plugin | Kind | What it connects |
| --- | --- | --- |
| [tongji](tongji/) | Source | Tongji University: recorded lectures and Canvas, through the university's identity provider |
| [fudan](fudan/) | Source | Fudan University: iCourse recorded lectures through WebVPN, and Canvas, through UIS |

Source plugins are written in Go on the shared provider SDK in [`sdk/provider`](../sdk/provider). Build one for this device with:

```sh
CGO_ENABLED=0 go build -trimpath -o plugins/<id>/bin/provider-linux-x64 ./plugins/<id>
```

The `bin/` directories are build output and are not committed; release builds attach one executable per platform.

To try the plugins in Coursive before they are released, pack them into a local index and point the daemon at it; they then appear under 插件 → 发现 → 来源插件:

```sh
node scripts/pack-sources.mjs --out /tmp/coursive-market
COURSIVE_PLUGIN_INDEX=/tmp/coursive-market/index.json coursive
```

## General v3 plugins

Start with the [canvas template](../templates/canvas-plugin/) for a Pi plugin with declarative buttons. Use the [agent example](../templates/agent-plugin/) for a conversation extension. The [host guide](https://github.com/WALKERKILLER/Coursive/blob/dev/docs/plugin-v3-guide.md) documents service requirements, permission checks and slot targets. Select an unclaimed lowercase ID, use it for the folder and manifest, and declare a compatible API range. New selection and renderer slots require 3.1.0. Keep the selection action payload limited to the selection. Use the owner's keyed renderer for its own objects and provide a readable text fallback.

List exact runtime files, imported modules and documentation under package.json's `files`. The packer adds package.json. A file may be up to 1 MiB. Packages must be self-contained. Avoid globs, symlinks, install scripts, dependency trees, secrets and external datasets. Provide a checksum-based local import path for large user data. Keep tests and `sim/cases.json` outside the release list.

Set `RULES` to a Coursive checkout at the CI revision, install its agent dependencies, and test the plugin from this repository's root.

```sh
npm ci --prefix "$RULES/agent" --ignore-scripts
node "$RULES/agent/scripts/plugin-sim.mjs" templates/canvas-plugin
node scripts/validate.mjs
node --test 'scripts/*.test.mjs' 'plugins/**/*.test.mjs'
node scripts/pack-sources.mjs --all --out /tmp/cp-packed
node scripts/check-manifests.mjs --rules "$RULES" --files --index /tmp/cp-packed/index.json
node scripts/publish.mjs --into /tmp/cp-dry --dry-run
```

The pack command emits one deterministic npm-layout archive for a general plugin. Its marketplace version has platform `any` and uses the manifest API range. Native sources keep their separate platform archives and source market engine. The publish workflow merges new versions into the signed index. Never edit a released version or add an official plugin to the submission index. Bump package.json for each release. Local dry runs neither sign nor upload.
