# Brooks Studio

[打开工作台](https://brooks-leee.github.io/) · [草地实验室](https://brooks-leee.github.io/meadow/)

用一个网址查看最近发布的作品。首页用 Canvas 绘制交互粒子，草地实验室用 WebGPU。整个站点是静态文件，不需要后端、第三方图床或在线二维码服务。

## 在设备之间切换

- 在自己的设备打开个人书签，主按钮直达本次对话和文章。顶部的「对话归档」和「书架目录」打开完整文件夹。手机上可以从右上角的菜单进入目录。
- 点「手机看」，用另一台自己的设备扫码。浏览器可保存入口，文档权限由 Google Drive 验证。公共电脑用完后，点页脚的「清除此设备的个人入口」，并按需清理浏览历史和退出云盘账号。
- 普通首页不含私人文档、对话编号和文件夹地址。没有个人书签时，按钮在当前登录的 Drive 中查找相应文件夹。公开分享请使用上方普通首页。
- 阅读版是保存时的问答记录。原电脑可以用「回到原对话」唤起 Codex。手机继续本地会话需要在 ChatGPT 的 Remote 中连接原电脑并选中对应标题。详见 [OpenAI 远程使用说明](https://developers.openai.com/blog/mastering-codex-remote-for-engineering)。
- 手机端可将首页添加到主屏幕。首次在新浏览器中打开仍需联网。文档实际内容始终由云盘提供。

## 预览效果

1. 进入实验室，选择全景、贴地或俯瞰。拖动转向，滚轮或「更多参数」中的视角滑块缩放。可以用方向键转动镜头，空格暂停。
2. 先暂停，点「对比」固定 A 图，只改一个参数，再拖动中线对照 B 图。截图按钮保存当前 B 图。切换机位或重置会结束对比。
3. 点「分享参数」扫码或复制链接。链接保存了机位、视角、植被、风向、时间相位、调试和暂停状态。图片和个人书签不会附在分享链接里。
4. 细节层次用远近颜色表示。候选点经过距离、密度、视锥和路径筛选后，写入间接绘制缓冲。显示的草叶数是提交绘制的数量，遮挡测试发生在绘制阶段。GPU 计时由浏览器能力决定，缺失时显示横线，时间量化为零时显示约零。
5. 触摸设备默认缩短渲染距离，降低采样率。相同参数不保证不同设备上逐像素相同。无 WebGPU 时展示默认场景实录和分享参数，不能实时改图。

## 本地运行和更新

用 HTTP 服务打开页面。直接双击 HTML 会影响模块加载和 WebGPU。

```sh
python -m http.server 8080 --bind 127.0.0.1
```

在浏览器访问 `http://127.0.0.1:8080/`。站点不需要安装 npm 运行依赖。发布前用 Node.js 写入版本号，检查改动后再提交推送。

```sh
node tools/release.mjs
git status --short
git diff --check
git add -u
git diff --cached --stat
git commit -m "Update studio previews"
git push origin main
```

新增作品文件需单独检查并加入提交。GitHub Pages 从 main 根目录发布。首页在打开、回到前台和停留时检查版本，检测到新版本会重新载入。实验室只显示更新提示，避免中断调参。电脑上尚未发布的改动不会出现在其他设备。

## 项目来源

- 《剑客村长》直接链接到独立的 [项目站](https://brooks-leee.github.io/penguin-xiake/)，跟随该项目自己的部署。
- 《火箭飞鼠》来自已公开的游戏分支，当前快照见 [revision.txt](flight/revision.txt)。更新时先审查目标提交，再运行 `node tools/import-flight.mjs <本地游戏仓库> <提交哈希>`，核对 flight 目录、封面和运行效果后发布。工具不切换原仓库分支。
- 封面和预览视频是已发布素材。修改视觉效果后，需重新采集并发布相应封面。
- 字体 Manrope 以 [SIL OFL](vendor/Manrope-OFL.txt) 授权。二维码通过本地 [qrcode-generator](vendor/LICENSE.txt) 生成。
