# A-Lab

[English](README.md)

一组能上手玩的物理小实验，全部在浏览器里实时绘制。打开 **https://rockaneroll.github.io/A-Lab/** 就能看。

- **主页：** 一滩磁流体，你的鼠标就是磁铁。
- **Chladni：** 钢板上的颜料粉，换一个音高，图案就重新排一次。
- **Marble：** 水面上的墨。滴墨、梳纹，再存成 SVG。
- **Prism：** 一束白光和三块玻璃，按折射定律弯折。
- **Waveless：** 马可·奥勒留的《沉思录》配 house 节拍。十二句话的字母借来、响过、再还回去。点或敲一个字母让它响，拖动或按方向键滤波，空格暂停，F 全屏。

画面全部由代码生成，没有 3D 模型、贴图、录音、依赖和构建步骤。

## 做成你自己的

1. 在 GitHub 上点 **Use this template**。
2. 改 `src/site.js`：源码链接和实验列表。再把各个 HTML 页面里的 A-Lab 换成你的名字。
3. 在 **Settings > Pages** 里选择从 `main` 分支的 `/` 目录部署。

## 本地运行

任何静态服务器都行：

```sh
python3 -m http.server 8000
```

## 加一个实验

1. 把 `experiments/starter` 复制成 `experiments/你的实验名`。在 `index.html` 里写上名字和一句说明，在 `main.js` 里画。
2. 在 `src/site.js` 里加一行，`slug` 就是文件夹名。

主页会自动列出它。想让磁流体变成专属形状，就在 `src/hub.glsl.js` 的 `GLYPHS` 里加一个名字，再在 `glyph()` 里写出对应的轮廓。

## 检查

需要 Node 22 或更新版本，不用装任何东西。

```sh
npm run check
```

它会检查物理计算和音乐、脚本能不能解析、实验是否都列在主页、链接在子目录下能不能用，以及页面有没有从别的服务器加载东西。

## 浏览器支持

主页需要 WebGL2，没有时显示一个普通字母。其他页面用 2D 画布。系统开启“减少动态效果”后，主页、Marble 和 Prism 在你碰它们之前保持静止，Waveless 不再闪动。

## 许可

代码用 [MIT](LICENSE)，Archivo 字体用 [SIL Open Font License](assets/fonts/OFL.txt)。Waveless 里的句子取自 George Long 1862 年的英译本，属于公共领域。
