# 浦江入夜

双击 `dist/pujiang.html` 可离线打开。进入网页时是蓝调时刻，右上角可切换暖阳或灯光秀。用鼠标或手指划过江面，调节钮可改变江面微浪、触水涟漪和轮渡航速。航速设为 0 可停船。

## 灯光秀

点「灯光秀」即从开头播放，每轮约 20 秒。玻璃幕墙上的灯带按街区接力，东方明珠上球体的灯具向天际线和江面扫动，外滩保留暖金色。光束与建筑都参与江面反射。蓝青、靛紫、玫红和金色的时序为本沙盘编排。直接打开以 `#show` 结尾的网页地址也能进入这一模式。

视觉参考来自张挺拍摄、编辑的[《文汇报》浦江光影秀现场视频](https://www.whb.cn/zhuzhan/hsttupian/20200930/373335.html)。楼宇的分区联动另参考[上海市景观中心展演记录](https://www.shanghai.gov.cn/nw18454/20250423/7712092eadad42ddbe1ddab333cbaa9e.html)。

## 开发

安装 Node.js 和 pnpm 后，在项目目录运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

运行 `pnpm build` 会做 TypeScript 检查、打包并生成内嵌脚本、样式和照明贴图的独立 HTML 文件。

## 场景

四座地标共用垂直比例。街区和两岸水平距离为构图做了压缩。建筑、树木、泊位、轮渡和底座全部用几何体或顶点数据生成。

- `src/scene/landmarks.ts` 描述东方明珠的球体与支架、金茂大厦的分层退台、环球金融中心的贯通开口，以及上海中心的扭转立面。
- `src/scene/districts.ts` 和 `urbanDetail.ts` 生成江湾、路网、两岸街区、码头与轮渡航线。合并静态几何体以减少绘制调用。
- `src/water/useHeightfield.ts` 在两张 GPU 纹理上推进波动方程，通过岸线掩膜限定传播范围。`useRiverReflection.ts` 渲染镜像天际线；水面根据局部坡度扰动倒影，并依据轮渡位置、方向和速度绘制尾流。
- `src/scene/Scene.tsx` 按屏幕大小和观测帧率调整像素密度、阴影、波场与后期效果。相机、建筑和底座保持固定。

环境光贴图随网页打包。照明来自 [Poly Haven 的 Studio Small 03（CC0）](https://polyhaven.com/a/studio_small_03)。
