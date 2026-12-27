# Vice Living 简体中文汉化版（v1.23）

**在罪恶城安家。** 用游戏自带的手机买房、买家具、车库、产业、汽车、船、飞机、衣服和宠物，然后真正住进去：像《模拟人生》一样布置房屋，让杰森或露西亚搬进来，把车停进自己的车库，给自己的店雇员工。这是《GTA VI》PC 版模组 **Vice Living** 的简体中文汉化版。

本帖基于官方 [pictoe/vice-living](https://github.com/pictoe/vice-living) **v1.23**，汉化范围为游戏内手机应用、世界交互提示、Kerosene 菜单、以及住宅 / 家具 / 服装 / 宠物 / 产业 / 车辆等全部数据名称。完整的英文原版手册见 [vice-living/README.md](vice-living/README.md)。

## 下载与安装

1. 关闭游戏。
2. 到本仓库的 [Releases](../../releases/latest) 下载 **ViceLiving.zip**，右键“全部解压缩”。
3. 双击解压目录里的 **Install.cmd**：它会自动寻找游戏目录，也可以把游戏文件夹拖到它上面。安装器会先备份你的存档数据，不会动游戏本体文件。
4. 进入游戏，打开手机（方向键上 / **↑**），翻到主页最后一页即可看到“房产、汽车、家具、产业、布置房屋、精品服饰、宠物”七个中文应用。

卸载运行 **Uninstall.cmd**，你的房子、车辆、家具等存档都会保留。重新安装新版本时同样直接运行新版 **Install.cmd** 即可。

需要的前置环境与官方原版一致：支持 `.asi` 的加载器（如 VODKA / larp-more-better）、[VISE](https://github.com/letilav0/VISE) 0.6 或更新版本、Microsoft Edge WebView2（Windows 10/11 自带）。详细排障与按键说明请看 [vice-living/README.md](vice-living/README.md)（英文）。

## v1.23 更新要点

- 新增六套**现成住宅**（Beach House、Neon Nights、Coral Cove、After Hours、Palm House、Arcade Den），可在“布置房屋”中直接套用。
- 新增**居家动作**：从前门走进自己家、在家吃喝洗漱锻炼、与同住的人拥抱互动等。
- 新增**雇佣员工**、**翻新工程车（project car）**、**房车（motorhome）居住**等玩法。
- 家具、住宅、汽车、服装、沙龙与宠物等条目全面更新；手机端支持多语言切换（本汉化版已默认锁定为简体中文）。

## 本汉化版的改动

- `vice-living/phone-apps/app/lang/zh-CN.txt`：v1.23 原生语言包（17,888 条），手机页面（`lang.js`）与世界文字（`vice-living/src/lang.cpp`）共用。
- `vice-living/phone-apps/app/apps.json`：七个应用名称汉化（房产 / 汽车 / 家具 / 产业 / 布置房屋 / 精品服饰 / 宠物）。
- `zh-patch/locales/{zh-CN,en-US}.ini`：Kerosene 菜单语言文件，修正了 v1.23 家具等词条与新版冲突的译名（如 Furniture 旧译“外装件”改为“家具”）。
- `zh-patch/settings.ini`、`zh-patch/language.ini`：默认 `language=zh-CN`。
- `kerosene/src/ui.cpp`、`kerosene/src/i18n.cpp`：小改动，让菜单标题、菜单项、说明和输入提示也能读取 `phone\app\lang\zh-CN.txt`（包括运行时拼接的动态菜单文本），未翻译的字符串回退到 Kerosene 旧语言包或英文。
- 其余源码与官方 v1.23 保持一致；编译在 GitHub Actions 上用官方 `build.bat`（MSVC）完成，产出 `ViceLiving.asi`、`ViceLivingLink.asi`、`ViceLivingPictures.dll`，再叠到官方 v1.23 发布包上打包成可安装的 `ViceLiving.zip`。

> 说明：游戏内日志、调试输出和少量仅供开发用途的文本保留英文；游戏自带的人名、地名与品牌名按原版习惯保留或音译。

## 从源码 / 云端构建

代码与英文原版完全同构，无本地编译器依赖：推送到 `zh-cn` 分支或手动运行 **Actions → zh-CN build (MSVC) + checks + release (v1.23)**。工作流会依次执行：

1. `checks`：JS 语法检查、`zh-patch/check_locale.py`（语言文件格式、占位符、应用名称、语言设置与源码钩子）。
2. `build`（windows-latest）：`vice-living\build.bat` 生成三个二进制产物。
3. `package`：下载官方 v1.23 `ViceLiving.zip` 并覆盖本仓库编译出的文件与汉化文件，生成最终发布包 `ViceLiving.zip` 与 `SHA256SUMS.txt`。

推送形如 `v1.23-zh.1` 的 tag 时，工作流会自动创建同名 GitHub Release 并上传发布包。

## 致谢与许可

- 原版模组：[pictoe/vice-living](https://github.com/pictoe/vice-living)（作者 pictoe），内嵌 [Kerosene](https://github.com/ACDevkit/Kerosene)（MIT，© ACDevkit 及贡献者），手机框架源自 [phone-kit](https://github.com/dazacode/phone-kit)（MIT / Apache-2.0）。
- Kerosene 简体中文语言包：xuanwoa（github.com/xuanwoa）。
- 本仓库简体中文汉化与同步维护：[xiaoxiaosail](https://github.com/xiaoxiaosail)。

本项目为爱好者作品，与 Rockstar Games 无关。