# 3D 元素周期表

可以转动、放大的三维元素周期表。118 种元素各有一件立体标本，还能看晶体结构和原子模型。所有模型都由代码生成，没有用图片贴图。

## 打开

**[在线打开](https://kslkey18-alt.github.io/periodic-table-3d/)**

下载后双击 `play.html` 即可，需要支持 WebGL 2 的浏览器。整个文件夹也可以原样放到任何静态网站上。

正文字体从 Google Fonts 加载，连不上时会改用系统字体，不影响使用。

## 文件

| 文件 | 内容 |
|---|---|
| `play.html` | 周期表本体：页面结构和脚本加载顺序 |
| `index.html`、`intro/` | 网页的开场：往下滑，镜头挨个走过标本墙 |
| `css/style.css` | 界面样式 |
| `css/names.css` | 118 个元素名称的字体子集（多数系统缺少后面的新造字） |
| `js/data.js` | 元素数据和说明文字 |
| `js/specimens.js` | 118 件标本的建模 |
| `js/crystal.js` | 晶体结构 |
| `js/atom.js` | 原子模型 |
| `js/kit.js` | 建模工具：切割、旋转成形、扫掠、等值面、立体文字等 |
| `js/materials.js` | 材质和着色器 |
| `js/scene.js` | 场景、灯光、镜头、点选和动画 |
| `js/app.js` | 资料面板、搜索、筛选、键盘操作 |
| `js/glyphs.js` | 立体文字的字形轮廓 |
| `js/three.r170.min.js` | three.js r170，只把末尾的 `export` 换成了 `window.THREE` |

想改某件标本，就在 `js/specimens.js` 里找以元素符号命名的函数，例如 `Au(s)`，改完刷新页面。`s.q` 是精细程度：0 是手机上的周期表，1 是电脑上的周期表，2 是展台近看。

## 数据来源

- 原子量取自 IUPAC。熔点、沸点、密度、电负性、电离能是 CRC 手册的数值，经 [mendeleev](https://github.com/lmmentel/mendeleev) 数据库取得。共价半径取自 Pyykkö。
- 钾、锰、锶、锝、钌、钚、镅的密度改用晶格常数推算的值，因为数据库里的数值与晶体结构对不上。
- 晶格常数按已知的文献值录入，没有逐条回查原文。由它们反算出的密度，多数与数据库相差不到 2%。用于教学或发表前，请再核对原始资料。

## 已知的局限

- 标本照真实样品的外观建模，不是扫描件。
- 砹和 100 号以后的元素从未有过肉眼可见的样品，用原子核模型代替。
- 只在软件渲染的 Chromium 里测试过，没有在真实手机和显卡上测过流畅度。

## 第三方授权

- three.js：MIT，见 `licenses/three.js-MIT.txt`
- Noto Sans SC、Archivo：SIL Open Font License 1.1，见 `licenses/NotoSansSC-OFL.txt` 和 `licenses/Archivo-OFL.txt`
