<div align="center">

# 🧪 Fini 的模型实测馆 · Model Lab

**前沿大模型纯代码 3D WebGL、物理仿真、着色器与交互前端实测标本库**

*同一道题，不同前沿模型各自交卷——完整保留原始 Prompt、干净可读的生成源码，并支持在浏览器里实时双开同屏对决。*

[![在线实测馆](https://img.shields.io/badge/在线交互实测-lab.finiyang.com-ff4d1c?style=for-the-badge)](https://lab.finiyang.com/)
[![实测题目](https://img.shields.io/badge/收录题型-49_组实测-1467ed?style=for-the-badge)](#全部实测标本目录)
[![模型构建](https://img.shields.io/badge/模型成品-92_份源码-111827?style=for-the-badge)](#全部实测标本目录)
[![关注 @FiniYang](https://img.shields.io/badge/X-@FiniYang-000000?style=for-the-badge&logo=x)](https://x.com/FiniYang)

[English](./README.md) · 简体中文 · [在线展馆](https://lab.finiyang.com/) · [许可与商用说明](./RIGHTS.md)

</div>

---

## 精选实测画面

点击图片直接进入 **[lab.finiyang.com](https://lab.finiyang.com/)** 实时互动/同屏对比，点击标题直达对应源码目录与原始 Prompt。

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/#navigator-station:split">
        <img src="./previews/navigator-station.jpg" alt="流浪地球 · 领航员号国际空间站" width="100%" />
      </a><br />
      <strong><a href="./specimens/navigator-station/">流浪地球 · 领航员号国际空间站</a></strong><br />
      <sub>GPT-6.3 Astra vs Gemini 4 Neon 2 vs Gemini 4 Neon</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/#tang-luoyang-mingtang">
        <img src="./previews/tang-luoyang-mingtang.jpg" alt="盛唐洛阳 · 万象神宫明堂天堂与上元千帆灯海" width="100%" />
      </a><br />
      <strong><a href="./specimens/tang-luoyang-mingtang/">盛唐洛阳 · 万象神宫明堂天堂与上元千帆灯海</a></strong><br />
      <sub>GPT-6.3 Astra</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/#harbin-ice-world">
        <img src="./previews/harbin-ice-world.jpg" alt="哈尔滨冰雪大世界 · 冰城极光与超级冰滑梯" width="100%" />
      </a><br />
      <strong><a href="./specimens/harbin-ice-world/">哈尔滨冰雪大世界 · 冰城极光与超级冰滑梯</a></strong><br />
      <sub>GPT-6.3 Astra</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/#forbidden-tower:split">
        <img src="./previews/forbidden-tower.jpg" alt="故宫角楼 · 榫卯斗拱全木构解剖沙盘" width="100%" />
      </a><br />
      <strong><a href="./specimens/forbidden-tower/">故宫角楼 · 榫卯斗拱全木构解剖沙盘</a></strong><br />
      <sub>GPT-6.2 Astra vs Gemini 4 Neon</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/#chongqing-8d:split">
        <img src="./previews/chongqing-8d.jpg" alt="重庆 8D 山城雨夜微缩沙盘" width="100%" />
      </a><br />
      <strong><a href="./specimens/chongqing-8d/">重庆 8D 山城雨夜微缩沙盘</a></strong><br />
      <sub>GPT-6.2 Astra vs Gemini 4 Neon</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/#methalox-rocket:split">
        <img src="./previews/methalox-rocket.jpg" alt="液氧甲烷火箭发动机 · 全流量分级燃烧与马赫环" width="100%" />
      </a><br />
      <strong><a href="./specimens/methalox-rocket/">液氧甲烷火箭发动机 · 全流量分级燃烧与马赫环</a></strong><br />
      <sub>GPT-6.3 Astra vs Gemini 4 Neon vs GPT-6.2 Astra</sub>
    </td>
  </tr>
</table>

---

## 仓库定位

大多数 AI 编程展示只停留在一段录屏。**模型实测馆（Model Lab）** 持续归档我在 [@FiniYang](https://x.com/FiniYang) 公开发布的纯代码前端与 3D 实测标本：

- **同题横评**：覆盖 Claude、Gemini、GPT、Kimi 等前沿模型，专注检验单轮直出审美、空间几何、着色器光影与 WebAudio 合成上限。
- **全量干净源码**：共收录 **49 组实测 / 92 份模型源码**（位于 [`specimens/`](./specimens/)），已剔除 `node_modules` 与大体积录屏。
- **免安装在线对比**：所有作品均可在 **[lab.finiyang.com](https://lab.finiyang.com/)** 一键打开并支持 A/B 左右分屏实测。

> ⭐ **如果这些实测标本和 Prompt 对你评估模型或学习 WebGL/着色器有帮助，欢迎点一颗 Star 收藏**——每逢新模型发布都会持续同步更新。

---

## 全部实测标本目录

| # | 日期 | 实测标本 | 参测模型源码直达 | 题型 | 在线实测与原帖 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 01 | `2027-01-03` | [**香港维港 · 2027 五千架跨年无人机大秀**](./specimens/hk-victoria-drones-2027/) | [`GPT-6.3 Astra`](./specimens/hk-victoria-drones-2027/astra/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#hk-victoria-drones-2027) |
| 02 | `2026-12-31` | [**天然寺 · 青狮山禅院与许愿池钓灵龟**](./specimens/tianran-temple-turtle/) | [`GPT-6.3 Astra`](./specimens/tianran-temple-turtle/astra/) · [`Gemini 4 Neon`](./specimens/tianran-temple-turtle/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#tianran-temple-turtle:split) · [𝕏](https://x.com/FiniYang/status/2138971769331679410) |
| 03 | `2026-12-29` | [**醉翁亭 · 琅琊秋枫酿泉与云雾落神龙**](./specimens/zuiweng-pavilion-dragon/) | [`GPT-6.3 Astra`](./specimens/zuiweng-pavilion-dragon/astra/) · [`Gemini 4 Neon`](./specimens/zuiweng-pavilion-dragon/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#zuiweng-pavilion-dragon:split) · [𝕏](https://x.com/FiniYang/status/2137913044806353233) |
| 04 | `2026-12-27` | [**蓬莱仙岛 · 飞瀑灵峰与万剑云阶**](./specimens/penglai-immortal-isles/) | [`GPT-6.3 Astra`](./specimens/penglai-immortal-isles/astra/) · [`Gemini 4 Neon 2`](./specimens/penglai-immortal-isles/neon2/) · [`Gemini 4 Neon`](./specimens/penglai-immortal-isles/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#penglai-immortal-isles:split) · [𝕏](https://x.com/FiniYang/status/2137182965499089124) |
| 05 | `2026-12-27` | [**星际穿越 · 卡冈图雅黑洞与库珀空间站**](./specimens/gargantua-observatory/) | [`GPT-6.3 Astra`](./specimens/gargantua-observatory/astra/) · [`Gemini 4 Neon 2`](./specimens/gargantua-observatory/neon2/) · [`Gemini 4 Neon`](./specimens/gargantua-observatory/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#gargantua-observatory:split) · [𝕏](https://x.com/FiniYang/status/2129293127714324836) |
| 06 | `2026-12-25` | [**哈尔滨冰雪大世界 · 冰城极光与超级冰滑梯**](./specimens/harbin-ice-world/) | [`GPT-6.3 Astra`](./specimens/harbin-ice-world/astra/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#harbin-ice-world) · [𝕏](https://x.com/FiniYang/status/2136392578283286682) |
| 07 | `2026-12-23` | [**二十四节气天文年鉴 · 黄道星盘与檐下圭表**](./specimens/solar-terms-almanac/) | [`Claude Opus 5.6`](./specimens/solar-terms-almanac/opus56/) | 多轮视觉实测 | [▶ 在线试玩](https://lab.finiyang.com/#solar-terms-almanac) · [𝕏](https://x.com/FiniYang/status/2135633960105660488) |
| 08 | `2026-12-22` | [**画龙 · Draw a Dragon（水墨点睛飞行短片游戏）**](./specimens/dragon/) | [`Claude Opus 5.6`](./specimens/dragon/opus56/) | 多轮视觉实测 | [▶ 在线试玩](https://lab.finiyang.com/#dragon) · [𝕏](https://x.com/FiniYang/status/2135577981745864758) |
| 09 | `2026-12-22` | [**掌心 · In Your Palm（无限递归 3D 互动短片）**](./specimens/palm/) | [`Claude Opus 5.6`](./specimens/palm/opus56/) | 多轮视觉实测 | [▶ 在线试玩](https://lab.finiyang.com/#palm) · [𝕏](https://x.com/FiniYang/status/2135393674867474623) |
| 10 | `2026-12-22` | [**按住 · Hold（8 分钟心跳交互粒子短片）**](./specimens/hold/) | [`Claude Opus 5.6`](./specimens/hold/opus56/) | 多轮视觉实测 | [▶ 在线试玩](https://lab.finiyang.com/#hold) · [𝕏](https://x.com/FiniYang/status/2135344830968730094) |
| 11 | `2026-12-21` | [**广州塔 · 珠江夜色与千架无人机光影大典**](./specimens/canton-tower-drones/) | [`GPT-6.3 Astra`](./specimens/canton-tower-drones/astra/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#canton-tower-drones) · [𝕏](https://x.com/FiniYang/status/2135692393189937496) |
| 12 | `2026-12-19` | [**台北 101 · 信义夜色与 2027 跨年烟火大典**](./specimens/taipei-101-fireworks/) | [`GPT-6.3 Astra`](./specimens/taipei-101-fireworks/astra/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#taipei-101-fireworks) · [𝕏](https://x.com/FiniYang/status/2134293525198151824) |
| 13 | `2026-12-17` | [**盛唐洛阳 · 万象神宫明堂天堂与上元千帆灯海**](./specimens/tang-luoyang-mingtang/) | [`GPT-6.3 Astra`](./specimens/tang-luoyang-mingtang/astra/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#tang-luoyang-mingtang) · [𝕏](https://x.com/FiniYang/status/2133485848889061664) |
| 14 | `2026-12-13` | [**南天门计划 · 鸾鸟空天母舰（正式版重制）**](./specimens/nantianmen-carrier/) | [`GPT-6.3 Astra`](./specimens/nantianmen-carrier/astra/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#nantianmen-carrier) · [𝕏](https://x.com/FiniYang/status/2132378551211139416) |
| 15 | `2026-12-13` | [**山海经 · 东海汤谷扶桑十日**](./specimens/fusang-ten-suns/) | [`GPT-6.3 Astra`](./specimens/fusang-ten-suns/astra/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#fusang-ten-suns) · [𝕏](https://x.com/FiniYang/status/2132044487329493245) |
| 16 | `2026-12-12` | [**液氧甲烷火箭发动机 · 全流量分级燃烧与马赫环**](./specimens/methalox-rocket/) | [`GPT-6.3 Astra`](./specimens/methalox-rocket/astra/) · [`Gemini 4 Neon`](./specimens/methalox-rocket/neon/) · [`GPT-6.2 Astra`](./specimens/methalox-rocket/astra62/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#methalox-rocket:split) · [𝕏](https://x.com/FiniYang/status/2131436404668612838) |
| 17 | `2026-12-11` | [**阿凡达 · 潘多拉哈利路亚悬浮群山**](./specimens/hallelujah-floating-mountains/) | [`GPT-6.3 Astra`](./specimens/hallelujah-floating-mountains/astra/) · [`Gemini 4 Neon`](./specimens/hallelujah-floating-mountains/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#hallelujah-floating-mountains:split) · [𝕏](https://x.com/FiniYang/status/2131239871096426873) |
| 18 | `2026-12-10` | [**长安上元灯会 · NB3 立体纸雕**](./specimens/nb3-changan-papercut/) | [`Nano Banana 3 × Neon`](./specimens/nb3-changan-papercut/nb3/) | 多轮视觉实测 | [▶ 在线试玩](https://lab.finiyang.com/#nb3-changan-papercut) · [𝕏](https://x.com/FiniYang/status/2131026833366040993) |
| 19 | `2026-12-10` | [**戴森环 · 赤道太空电梯与同步轨道船坞**](./specimens/space-elevator-drydock/) | [`GPT-6.3 Astra`](./specimens/space-elevator-drydock/astra/) · [`Gemini 4 Neon`](./specimens/space-elevator-drydock/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#space-elevator-drydock:split) · [𝕏](https://x.com/FiniYang/status/2130973288642031721) |
| 20 | `2026-12-10` | [**三体 · 第一舰队穿越星际尘埃云**](./specimens/trisolaris-first-fleet/) | [`GPT-6.3 Astra`](./specimens/trisolaris-first-fleet/astra/) · [`Gemini 4 Neon`](./specimens/trisolaris-first-fleet/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#trisolaris-first-fleet:split) · [𝕏](https://x.com/FiniYang/status/2130884047325053314) |
| 21 | `2026-12-07` | [**布达拉宫 · 日照金山与红白宫堡剖面**](./specimens/potala-palace/) | [`GPT-6.2 Astra`](./specimens/potala-palace/astra/) · [`Gemini 4 Neon`](./specimens/potala-palace/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#potala-palace:split) · [𝕏](https://x.com/FiniYang/status/2129878188310360174) |
| 22 | `2026-12-07` | [**光环 · 万里星环穹顶与巨行星日蚀**](./specimens/orbital-halo/) | [`GPT-6.3 Astra`](./specimens/orbital-halo/astra/) · [`Gemini 4 Neon`](./specimens/orbital-halo/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#orbital-halo:split) · [𝕏](https://x.com/FiniYang/status/2129849909897531668) |
| 23 | `2026-12-07` | [**浮游形态志 · 绮缘水母**](./specimens/nacre-medusa/) | [`GPT-6.3 Astra`](./specimens/nacre-medusa/astra/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#nacre-medusa) · [𝕏](https://x.com/FiniYang/status/2129754671460016167) |
| 24 | `2026-12-06` | [**Puffer Jelly. · 果冻小河豚气球**](./specimens/puffer-jelly/) | [`GPT-6.3 Astra`](./specimens/puffer-jelly/astra/) · [`Gemini 4 Neon 2`](./specimens/puffer-jelly/neon2/) · [`Gemini 4 Neon`](./specimens/puffer-jelly/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#puffer-jelly:split) · [𝕏](https://x.com/FiniYang/status/2129611977307643910) |
| 25 | `2026-12-06` | [**昆仑悬空天宫 · 九霄云海与浑天星轨**](./specimens/kunlun-palace/) | [`GPT-6.3 Astra`](./specimens/kunlun-palace/astra/) · [`Gemini 4 Neon 2`](./specimens/kunlun-palace/neon2/) · [`Gemini 4 Neon`](./specimens/kunlun-palace/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#kunlun-palace:split) · [𝕏](https://x.com/FiniYang/status/2130237984490336608) |
| 26 | `2026-12-06` | [**流浪地球 · 领航员号国际空间站**](./specimens/navigator-station/) | [`GPT-6.3 Astra`](./specimens/navigator-station/astra/) · [`Gemini 4 Neon 2`](./specimens/navigator-station/neon2/) · [`Gemini 4 Neon`](./specimens/navigator-station/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#navigator-station:split) · [𝕏](https://x.com/FiniYang/status/2129454274044133750) |
| 27 | `2026-12-05` | [**九龙城寨 · 立体迷宫与启德低空客机**](./specimens/kowloon-walled/) | [`GPT-6.2 Astra`](./specimens/kowloon-walled/astra/) · [`Gemini 4 Neon`](./specimens/kowloon-walled/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#kowloon-walled:split) · [𝕏](https://x.com/FiniYang/status/2129047851720474944) |
| 28 | `2026-12-04` | [**汴京虹桥与西湖烟雨 · 宋式贯木拱桥力学解剖**](./specimens/west-lake/) | [`GPT-6.2 Astra`](./specimens/west-lake/astra/) · [`Gemini 4 Neon`](./specimens/west-lake/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#west-lake:split) · [𝕏](https://x.com/FiniYang/status/2128776772669866026) |
| 29 | `2026-12-03` | [**恒山悬空寺 · 绝壁插梁木构力学解剖**](./specimens/xuankong-temple/) | [`GPT-6.2 Astra`](./specimens/xuankong-temple/astra/) · [`Gemini 4 Neon`](./specimens/xuankong-temple/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#xuankong-temple:split) · [𝕏](https://x.com/FiniYang/status/2128430165277511744) |
| 30 | `2026-12-02` | [**三体 · 红岸基地与水滴探测器**](./specimens/three-body-redcoast/) | [`GPT-6.2 Astra`](./specimens/three-body-redcoast/astra/) · [`Gemini 4 Neon`](./specimens/three-body-redcoast/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#three-body-redcoast:split) · [𝕏](https://x.com/FiniYang/status/2128032410897936473) |
| 31 | `2026-12-01` | [**三星堆 · 一号青铜神树与祭祀坑剖面**](./specimens/sanxingdui/) | [`GPT-6.2 Astra`](./specimens/sanxingdui/astra/) · [`Gemini 4 Neon`](./specimens/sanxingdui/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#sanxingdui:split) · [𝕏](https://x.com/FiniYang/status/2127717393275224425) |
| 32 | `2026-12-01` | [**敦煌莫高窟 · 九层楼与大佛崖窟剖面**](./specimens/dunhuang-mogao/) | [`GPT-6.2 Astra`](./specimens/dunhuang-mogao/astra/) · [`Gemini 4 Neon`](./specimens/dunhuang-mogao/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#dunhuang-mogao:split) · [𝕏](https://x.com/FiniYang/status/2127679677888401629) |
| 33 | `2026-11-27` | [**复兴号穿江南 · 姑苏雨巷与穿湖地铁**](./specimens/jiangnan-fuxing/) | [`GPT-6.2 Astra`](./specimens/jiangnan-fuxing/astra/) · [`Gemini 4 Neon`](./specimens/jiangnan-fuxing/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#jiangnan-fuxing:split) · [𝕏](https://x.com/FiniYang/status/2126571658836381899) |
| 34 | `2026-11-27` | [**大唐上元夜 · 巨型花灯楼与水运浑天仪**](./specimens/changan-lantern/) | [`GPT-6.2 Astra`](./specimens/changan-lantern/astra/) · [`Gemini 4 Neon`](./specimens/changan-lantern/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#changan-lantern:split) · [𝕏](https://x.com/FiniYang/status/2127324564686332278) |
| 35 | `2026-11-27` | [**流浪地球 · 行星发动机与地下城三层剖面**](./specimens/wandering-earth/) | [`GPT-6.2 Astra`](./specimens/wandering-earth/astra/) · [`Gemini 4 Neon`](./specimens/wandering-earth/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#wandering-earth:split) · [𝕏](https://x.com/FiniYang/status/2126899882183291193) |
| 36 | `2026-11-27` | [**故宫角楼 · 榫卯斗拱全木构解剖沙盘**](./specimens/forbidden-tower/) | [`GPT-6.2 Astra`](./specimens/forbidden-tower/astra/) · [`Gemini 4 Neon`](./specimens/forbidden-tower/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#forbidden-tower:split) · [𝕏](https://x.com/FiniYang/status/2126224946619888016) |
| 37 | `2026-11-26` | [**重庆 8D 山城雨夜微缩沙盘**](./specimens/chongqing-8d/) | [`GPT-6.2 Astra`](./specimens/chongqing-8d/astra/) · [`Gemini 4 Neon`](./specimens/chongqing-8d/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#chongqing-8d:split) · [𝕏](https://x.com/FiniYang/status/2125888104347410794) |
| 38 | `2026-11-24` | [**深海荧光生态缸 · 悬浮海洋立方体**](./specimens/biolume-abyss/) | [`GPT-6.2 Astra`](./specimens/biolume-abyss/astra/) · [`Gemini 4 Neon`](./specimens/biolume-abyss/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#biolume-abyss:split) · [𝕏](https://x.com/FiniYang/status/2125132455032316136) |
| 39 | `2026-11-22` | [**透明复古旁轴胶片机（两句话盲测）**](./specimens/leica-rangefinder/) | [`GPT-6.2 Astra`](./specimens/leica-rangefinder/astra/) · [`Gemini 4 Neon`](./specimens/leica-rangefinder/neon/) · [`Gemini 4 Carbon`](./specimens/leica-rangefinder/carbon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#leica-rangefinder:split) · [𝕏](https://x.com/FiniYang/status/2124350946935459867) |
| 40 | `2026-11-21` | [**极光核动力破冰科考船**](./specimens/polar-icebreaker/) | [`GPT-6.2 Astra`](./specimens/polar-icebreaker/astra/) · [`Gemini 4 Neon`](./specimens/polar-icebreaker/neon/) · [`Gemini 4 Carbon`](./specimens/polar-icebreaker/carbon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#polar-icebreaker:split) · [𝕏](https://x.com/FiniYang/status/2124197168915591175) |
| 41 | `2026-11-20` | [**莫奈风暴灯塔 · 世界空间厚涂油画岛**](./specimens/impasto-cape/) | [`GPT-6.2 Astra`](./specimens/impasto-cape/astra/) · [`Gemini 4 Neon`](./specimens/impasto-cape/neon/) · [`Gemini 4 Hydrogen`](./specimens/impasto-cape/hydrogen/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#impasto-cape:split) · [𝕏](https://x.com/FiniYang/status/2123807667026264561) |
| 42 | `2026-11-19` | [**皇家天文三轴陀飞轮腕表解剖台**](./specimens/tourbillon-horology/) | [`GPT-6.2 Astra`](./specimens/tourbillon-horology/astra/) · [`Gemini 4 Carbon`](./specimens/tourbillon-horology/carbon/) · [`Gemini 4 Neon`](./specimens/tourbillon-horology/neon/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#tourbillon-horology:split) · [𝕏](https://x.com/FiniYang/status/2123247940643000717) |
| 43 | `2026-11-18` | [**浦江入夜 · 陆家嘴微缩灯光秀**](./specimens/pujiang-dusk/) | [`GPT-6.2 Astra`](./specimens/pujiang-dusk/astra/) | 多轮视觉实测 | [▶ 在线试玩](https://lab.finiyang.com/#pujiang-dusk) |
| 44 | `2026-11-15` | [**暗金蒸汽机车 · 100% 爆炸拆解解剖室**](./specimens/brass-locomotive/) | [`Gemini 4 Hydrogen`](./specimens/brass-locomotive/hydrogen/) | 单轮极限 | [▶ 在线试玩](https://lab.finiyang.com/#brass-locomotive) · [𝕏](https://x.com/FiniYang/status/2122303514907214287) |
| 45 | `2026-11-15` | [**TP-7 桌面拉丝铝合金磁带机**](./specimens/tp7-field-deck/) | [`Gemini 4 Hydrogen`](./specimens/tp7-field-deck/hydrogen/) | 两句盲测 | [▶ 在线试玩](https://lab.finiyang.com/#tp7-field-deck) · [𝕏](https://x.com/FiniYang/status/2122255731411849691) |
| 46 | `2026-11-18` | [**掌中造物星盘 · 微缩行星演化球**](./specimens/pocket-planet/) | [`Gemini 4 Hydrogen`](./specimens/pocket-planet/hydrogen/) · [`GPT-6.1 Sol`](./specimens/pocket-planet/sol/) · [`GPT-6.2 Astra`](./specimens/pocket-planet/astra/) | 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#pocket-planet:split) · [𝕏](https://x.com/FiniYang/status/2121485828568592711) |
| 47 | `2026-11-08` | [**近日点 · 3D 鹈鹕 360° 立体骑车**](./specimens/pelican-perihelion/) | [`GPT-6.2 Sol`](./specimens/pelican-perihelion/gpt62-sol/) · [`GPT-6.2 Astra`](./specimens/pelican-perihelion/gpt62-astra/) | AB 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#pelican-perihelion:split) · [𝕏](https://x.com/FiniYang/status/2119474691727671736) |
| 48 | `2026-11-01` | [**苍岚之境 · 3D 半开放世界 RPG 切片**](./specimens/ashen-reach/) | [`GPT-6.2 Astra`](./specimens/ashen-reach/gpt62-astra/) | 单轮极限工程 | [▶ 在线试玩](https://lab.finiyang.com/#ashen-reach) · [𝕏](https://x.com/FiniYang/status/2116886715596243396) |
| 49 | `2026-10-23` | [**PELICAN // OVERDRIVE · 机甲鹈鹕骑车**](./specimens/pelican-overdrive/) | [`Gemini 4 Argon`](./specimens/pelican-overdrive/argon/) · [`Kimi K3.1 Pro`](./specimens/pelican-overdrive/kimi-k31/) | AB 同题横评 | [⚖️ 同屏对比](https://lab.finiyang.com/#pelican-overdrive:split) · [𝕏](https://x.com/FiniYang/status/2113689317545795727) |

---

## 本地运行方式

```bash
git clone https://github.com/finiking/model-lab.git
cd model-lab/specimens/harbin-ice-world/astra

# Vite / TypeScript 工程标本：
npm install && npm run dev

# 单文件 HTML 标本：
npx serve .
```

## 版权、署名与商业合作

- **非商业学习、复现与评测免费**：引用或二次演示请保留署名 **Fini Yang（[@FiniYang](https://x.com/FiniYang)）**，并附 [lab.finiyang.com](https://lab.finiyang.com/) 与本仓库链接。
- **同人 / 影视 / 地标灵感作品**：仅作模型技术能力非商业演示，不授予任何第三方 IP 或商标使用权，详见 [RIGHTS.md](./RIGHTS.md)。
- **商业授权、前沿模型首发实测与品牌互动作品定制**：[finiyang.com/work/](https://finiyang.com/work/)

---

<div align="center">
  作者：<a href="https://finiyang.com/">Fini Yang</a> · <a href="https://lab.finiyang.com/">模型实测馆</a> · <a href="https://atlas.finiyang.com/">山河造物志</a> · <a href="https://romdeck.com/">RomDeck 游盒</a> · <a href="https://x.com/FiniYang">@FiniYang</a>
</div>
