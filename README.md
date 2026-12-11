# 郑集镇漫游

从圆盘道北口进入，步行或骑行探索以瑞幸咖啡为中心、半径约 1,200 米的郑集镇。可在网页内调整时刻和天气。按 **B** 切换自行车，按 **G** 切换电动车；电动车 **W** 加油，**A / D** 转向，**S / 空格** 刹车。

[在线从圆盘道北口开始](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?view=market-north&time=17%3A20) · [同机位实机对照](./street-activity-proof.jpg) · [影像与建筑核对](./imagery.html)

使用支持 WebGL 2 的浏览器打开 GitHub Pages 站点。如需本地运行，可在此目录用 HTTP 静态服务器打开 `index.html`。模型按街区逐步下载。

- 建筑轮廓部分来自 [GlobalBuildingAtlas](https://doi.org/10.5194/essd-17-6647-2025)。道路参考 [OpenStreetMap](https://www.openstreetmap.org/copyright) 与百度地图。
- 地表参考 Copernicus Sentinel-2 数据，店面与街景参考百度地图地点页及街景。路边陈设、人车活动与天气为场景模拟。
- [Three.js 许可](./LICENSE.txt) · [Microsoft Rocketbox 人物资产许可](./Rocketbox-LICENSE.txt)


## 店招与沿街门面

已复核 612 处实体牌，其中 481 处用实拍可辨文字，128 处按经核对的商户名称排版，3 处原字样待核。牌板、文字和图案用三维几何呈现。确认过的门面保留实拍依据，其余按本地类型和尺度重建。

[店招核对与点位](./signs.html) · [实机画面](./solid-signs-proof.jpg) · [逐店核对表](./merchant-inventory.csv) · [模型验收](./sign-geometry-audit.json)

## 校园与人物

白天可在校内步道和操场遇到结伴走动、驻足交谈的学生。四校的步行和交谈活动共安排 104 名模拟学生，小学另有 3 名学生在半场练球。人数和活动按漫游场景设计。街面另有 115 款 Microsoft Rocketbox 角色，靠近时分批加载。角色来源与授权见 [来源记录](./rocketbox-v1/source.json) 和 [MIT 许可](./rocketbox-v1/LICENSE.txt)。

[郑集小学校内球场](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?school=primary&time=14%3A10) · [郑集镇中心中学](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?school=junior&time=14%3A10) · [郑集中学](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?school=senior&time=14%3A10) · [铜北中学](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?school=tongbei&time=14%3A10) · [丽芳照相馆修图工位](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?visit=li&spot=desk)

[小学球场实机图](./scene-views/primary-walk.jpg) · [中心中学校内实机图](./scene-views/junior-walk.jpg) · [照相馆肩后实录](./scene-views/li-retouch.mp4)

## 瑞幸吧台与小学篮球场

从顾客区看，咖啡机背板朝向柜台外侧。冲泡位的店员放杯、按键并接咖啡，取餐位的店员装袋递杯。[进入瑞幸吧台](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?visit=luck&spot=counter)

郑集小学校内的一副篮架用于三人半场练习。学生运球、传接、投篮，篮下的同伴接回或捡回球，再传回发起点。球场在白天开放，普通雨天会放慢节奏。开启街声后，走近场边可以听到拍球声。[走到小学篮球场边](https://zhaozhengdao1124-ctrl.github.io/zhengji-town-walk/?school=primary&spot=basketball&time=12%3A02)

[咖啡机员工侧](./scene-views/luckin-espresso-operator.jpg) · [瑞幸双工位实录](./scene-views/luckin-service.mp4) · [雨天球场实机图](./scene-views/primary-basketball-rain.jpg) · [半场篮球实录](./scene-views/primary-basketball.mp4)
