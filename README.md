# 郑集镇漫游 · 镇中心烟火版

从圆盘道北口进入，步行或骑行探索以瑞幸咖啡为中心、半径约 1,200 米的郑集镇。可在网页内调整时刻和天气。按 **B** 切换自行车，按 **G** 切换电动车；电动车 **W** 加油，**A / D** 转向，**S / 空格** 刹车。

[在线从圆盘道北口开始](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?view=market-north&time=17%3A20) · [同机位实机对照](./street-activity-proof.jpg) · [影像与建筑核对](./imagery.html)

使用支持 WebGL 2 的浏览器打开 GitHub Pages 站点。如需本地运行，可在此目录用 HTTP 静态服务器打开 `index.html`。模型按街区逐步下载。

- 建筑轮廓部分来自 [GlobalBuildingAtlas](https://doi.org/10.5194/essd-17-6647-2025)。道路参考 [OpenStreetMap](https://www.openstreetmap.org/copyright) 与百度地图。
- 地表参考 Copernicus Sentinel-2 数据，店面与街景参考百度地图地点页及街景。路边陈设、人车活动与天气为场景模拟。
- [Three.js 许可](./LICENSE.txt) · [Microsoft Rocketbox 人物资产许可](./Rocketbox-LICENSE.txt)

## 实体店招

目前有 601 家门店挂有实体店招。牌板、文字和标志按可辨照片制成几何，原照仅用于核对资料。招牌和旧门面照片分别核对，所有可见店招通过无 UV、无纹理的几何检查。牌面前 0.7 米另做正向与左右各 25 度的实体遮挡检查，遇到旧檐板与店招重叠按同一墙面校正。走到店面前可自由换角度，也可通过「查找店铺」选择门店的近看机位。

[实机对照](./solid-signs-proof.jpg) · [商户逐店台账](./merchant-inventory.csv) · [模型几何审计](./sign-geometry-audit.json) · [三向遮挡核验](./sign-legibility-audit.json) · [电动车实机](./electric-scooter-proof.jpg)
