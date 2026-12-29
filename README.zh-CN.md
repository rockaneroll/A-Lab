# A-Lab

[English](README.md)

一组能上手玩的物理小实验，全部在浏览器里实时绘制。打开 **https://alab.anthonyai.online/** 就能看。

整个实验室只有一组平行线，画在杜克蓝上。线上面不再画任何东西，所有形状都只来自线在哪里弯、有多粗。每个页面都从同一组直线开始，又回到同一组直线，所以换页时看起来像是线自己重新排了一遍。

- **主页：** 从页面里折出来的一个巨大的 A。指向一个名字，线就变成那个作品。
- **Chladni：** 振动板上的沙。板的起伏让线弯，沙让线变粗。换一个音高，图案就重新排一次。
- **Marble：** 线浮在水面上。滴墨、梳纹、用手划开，再存成 SVG。
- **Prism：** 线就是光，三块玻璃按折射定律让它们弯折。可以移动和转动玻璃，也可以转动光的方向。
- **Waveless：** 马可·奥勒留的《沉思录》配 house 节拍。十二句话的字母借来、响过、再还回去。点或敲一个字母让它响，拖动或按方向键滤波，空格暂停，F 全屏。

画面全部由代码生成，没有 3D 模型、贴图、录音、依赖和构建步骤。

## 做成你自己的

1. 在 GitHub 上点 **Use this template**。
2. 改 `src/site.js`：源码链接和实验列表。再把各个 HTML 页面里的 A-Lab 换成你的名字。颜色和线距在 `src/style.css` 最上面。
3. 删掉 `CNAME`，或者换成你自己的域名。
4. 在 **Settings > Pages** 里选择从 `main` 分支的 `/` 目录部署。

## 本地运行

任何静态服务器都行：

```sh
python3 -m http.server 8000
```

## 加一个实验

1. 把 `experiments/starter` 复制成 `experiments/你的实验名`，在 `index.html` 里写上名字和一句说明。
2. 在 `main.js` 里写 `field()`：几行 GLSL，对每个点回答线往旁边移多少、有多粗。其他的都已经做好。
3. 在 `src/site.js` 里加一行，`slug` 就是文件夹名。

每个页面都会自动列出它。想让它在主页有自己的形状，就在 `src/hub.glsl.js` 的 `GLYPHS` 里加一个名字，再在 `form()` 里加上对应的函数。

## 检查

需要 Node 22 或更新版本，不用装任何东西。

```sh
npm run check
```

它会检查物理计算和音乐、脚本能不能解析、实验是否都列在主页、链接在子目录下能不能用，以及页面有没有从别的服务器加载东西。

## 浏览器支持

主页、Chladni 和 Waveless 需要 WebGL2，没有时页面会说明。Marble 和 Prism 用 2D 画布。系统开启“减少动态效果”后，页面直接打开，形状在你碰它们之前保持静止，Waveless 不再闪动。

## 许可

代码用 [MIT](LICENSE)，Archivo 字体用 [SIL Open Font License](assets/fonts/OFL.txt)。Waveless 里的句子取自 George Long 1862 年的英译本，属于公共领域。
