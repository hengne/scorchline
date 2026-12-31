# 灼沙防线

[English](README.md) · **简体中文**

3D 五对五战术射击游戏，可以在浏览器里直接玩，也能安装到 Windows、macOS、安卓、鸿蒙和 iOS。离线单机，队友和对手由电脑控制。界面和配音支持中文、英文（**Scorchline**）和法文（**Ligne Ardente**），随时切换。

![游戏画面](docs/play.jpg)

- 两张地图：沙漠小镇、集装箱码头
- 爆破模式（购买、安放和拆除 C4）和团队死斗
- 四档电脑难度，每队 3 到 8 人
- 315 句配音，每种语言有一名播报员和四名队员
- 支持键鼠，也支持触屏和可选的辅助瞄准
- 地图、人物、枪械、贴图和音效全部由代码生成

## 下载

文件都在[最新发行版](../../releases/latest)里。

| 平台 | 文件 | 安装方法 |
|---|---|---|
| 任意浏览器 | `Scorchline-1.0.0-Web.html` | 单个文件，双击打开就能玩，不需要联网 |
| Windows 10 / 11 x64 | `Scorchline-1.0.0-Windows-x64-Setup.exe` | 双击安装，不需要管理员权限。没有代码签名，SmartScreen 提示时点"更多信息 → 仍要运行" |
| macOS 12 及以上（Apple 芯片） | `Scorchline-1.0.0-macOS-AppleSilicon.dmg` | 把应用拖进"应用程序"。没有公证，首次打开会被拦：到"系统设置 → 隐私与安全性"点"仍要打开" |
| 安卓 8 及以上 | `Scorchline-1.0.0-Android.apk` | 用手机打开，允许"安装未知应用" |
| HarmonyOS 4 及更早 | `Scorchline-1.0.0-Android.apk` | 与安卓相同 |
| HarmonyOS NEXT（5 及以上） | `Scorchline-1.0.0-HarmonyOS-unsigned.hap` | 用自己的华为开发者证书签名，再用 `hdc install` 安装 |
| OpenHarmony | `Scorchline-1.0.0-HarmonyOS.hap` | 已用 OpenHarmony 公开证书签名，用 `hdc install` 安装 |
| iPhone / iPad（iOS 15 及以上） | `Scorchline-1.0.0-iOS.ipa` 或 `Scorchline-1.0.0-iOS-Xcode.zip` | 苹果要求用自己的 Apple ID 签名：用 Sideloadly 或 AltStore 安装 IPA，或在 Mac 上打开 Xcode 工程 |

测试情况：网页版在 Chromium 和 WebKit 中测过，安卓版在安卓 14 模拟器中测过，Windows 安装包在 Wine 中测过。macOS、鸿蒙和 iOS 的包已构建并检查过，还没有在真机上运行。

## 操作

| 操作 | 键鼠 | 触屏 |
|---|---|---|
| 移动 / 跳 / 蹲 / 静步 | WASD / 空格 / C 或 Ctrl / Shift | 左侧拖动，右侧按钮 |
| 射击 / 开镜 | 鼠标左键 / 右键 | 开火键 / 瞄准键 |
| 换弹、切枪 | R、1–5、滚轮、Q | 换弹、切枪、投掷 |
| 购买、丢枪 | B、G | 购买 |
| 安放、拆除 C4、拾取 | 按住 E | 使用 |
| 战绩 / 暂停 | Tab / Esc | 战绩 / 暂停 |
| 切换语言 | L，或菜单里的按钮 | 菜单里的按钮 |

## 构建

```sh
cd game && npm install && node build.mjs   # 生成 game/dist/index.html
```

`scripts/all.sh` 在 Linux 上构建全部安装包，需要各平台工具链（安卓 SDK、OpenHarmony SDK、LLVM、NSIS、rcodesign、libdmg-hfsplus），默认放在 `~/devtools`，也可以用环境变量 `DEVTOOLS` 指定。脚本不删除旧文件，只移到 `_废弃/`。配音文件已包含在仓库里；用 `game/voice/make.mjs` 重新合成需要自备火山引擎语音客户端和密钥。

安卓签名密钥在 `platforms/android/keystore/`，不在仓库里，请自行备份。

## 作者

**Hengne Li** <lihengne@gmail.com>

使用了 [three.js](https://threejs.org)（MIT），桌面版使用 [Electron](https://www.electronjs.org)（MIT）。配音由豆包语音合成 2.0 生成。

## 许可证

[MIT](LICENSE) © 2026 Hengne Li
