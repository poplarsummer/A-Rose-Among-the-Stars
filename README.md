# A Rose Among the Stars

《小王子》背景下的中文 3D 第一人称叙事解谜冒险。v0.6 补齐「330 号星球的地理学家」和「地球 · 麦田与星光」，从 B 612 到地球共八个主章节。旧存档里已解锁的 329 可以直接回访。已完成 329 的玩家可以从手记前往 330。

[在线试玩 · GitHub Pages](https://poplarsummer.github.io/A-Rose-Among-the-Stars/)

## 本地试玩

在启用 WebGL 的桌面浏览器中打开随本轮交付的 `试玩.html` 即可试玩。如果需要从源码预览，在项目根目录运行下面的命令，再打开 [本地试玩](http://127.0.0.1:8126/game/)。

```powershell
python -m http.server 8126 --bind 127.0.0.1
```

| 操作 | 输入 |
| --- | --- |
| 移动与环顾 | WASD 与鼠标 |
| 调查、拾取、安放、使用机关 | 瞄准后按 E，安放时把准星对准附近的地面或安放点 |
| 旋转手中的物件 | Q / R |
| 翻开和合上旅行手记 | J |
| 释放鼠标 | Esc |
| 浏览器无法锁定鼠标时环顾 | 按住鼠标左键拖动 |

游戏按章节保存物件状态与谜题进展。刷新后选择「继续旅行」即可从当前章节入口继续。存档由浏览器保存在当前站点地址下。

在 326 走到舞台前的鼓掌点附近，面朝舞台按 E 鼓掌。听回声并观察空气里的尘纹与角色转头的方向。静音时仍可以用视觉线索解谜。

在 327 从桌边观察瓶影与杯印。用 E 拾放空瓶，拿在手中时用 Q / R 转动。留意桌面哪些印记还在影子里。

需要重新生成单文件试玩时，在仓库根目录运行 `python tools/build_offline.py`。静态站点与磁盘文件各自使用浏览器分配的存档空间。

在 328 用 E 拾放星图，拿在手中时用 Q / R 转动。观察同一组星点能否重合，再核对账本。

在 330 可以带着岩样回到桌边记录。地球的几个场景在同一张地图上，沿着岩脊、花园和麦田步行前往下一处，手记会保存已完成的故事阶段。

## 源码与发布

`game/` 是可直接托管的静态目录，包含 Three.js r160 及其 MIT 许可。无需安装依赖或构建。所有资源从相对路径加载，可放在仓库同名子路径下。程序生成低多边形场景和纸纹，音效使用 Web Audio 合成，中文文本为本作新写。

确定 GitHub 目标仓库后，把项目推送到 `main`，在仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。首次开启后可在 **Actions** 手动运行 **Publish game to GitHub Pages**。后续推送到 `main` 时同一工作流会上传 `game/` 并发布。若目标默认分支名称有别，同步修改工作流触发分支。工作流的部署记录会给出实际地址。 [GitHub Pages 发布配置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

[项目记录](PROJECT.md) · [世界设定与原著出处](docs/world.md)
