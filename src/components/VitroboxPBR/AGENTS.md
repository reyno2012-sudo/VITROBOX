# src/components/VitroboxPBR/
> L2 | Parent: ../AGENTS.md

Member list
pbrStudioEnv.ts: 程序化影棚 PMREM 光棚环境、阳极氧化微喷砂法线/粗糙度贴图与滚花纹贴图工厂。
pbrMaterials.ts: 五种金属 CMF 物理参数、博物馆级 AR 光学玻璃着色器与声学形变内凹玻璃振膜着色器（含双向冲程弧形高光偏移与同心声波微折射）。
pbrCabinetGeometry.ts: MORROR A2 风格 CNC 倒角铝框、双层光学玻璃、左右等径（r=0.98）独立立体声振膜材质古铜音圈透明喇叭与侧翼旋钮 3D CAD 几何体。
pbrSpeakerPhysics.ts: 左右声道独立二阶欠阻尼弹簧-质量-阻尼声学活塞物理模型，驱动真实鼓点冲程、弹性回吸（-Z）、低频微颤与橡胶折环保体积形变。
pbrWhiteCatTextures.ts: 极简模式 3D 白团子毛球猫黑豆玻璃眼、腮红脸部贴图、暖金焦外光斑、打呼 Z 字贴图与接地阴影工厂。
pbrWhiteCat.ts: 6 层体积毛绒着色器打造的 3D 纯白毛球团子猫（原高度 2/3 以内），支持五种活跃拟态、圣诞模式专属酒红天鹅绒迷你圣诞帽，以及暂停音乐后跃入右下透明喇叭口蜷缩打呼休息（含呼噜泡泡与飘升 Zzz 动效）。
pbrChristmasScene.ts: 圣诞模式 3D 北欧水晶雪球腔体场景，含 7 层落雪浮雕冷杉圣诞树、螺旋香槟金微灯串、吹制玻璃金属挂球、8 角星顶、丝带礼盒与支持拖拽晃动的 3D 物理飘雪。
VitroboxPBRStage.tsx: 双通道 WebGL PBR 硬件壳体、正常与全屏统一的 3D 白团子猫、圣诞雪球腔体与透视锁定 DOM 声学腔体组合舞台。
VitroboxPBRStage.css: 三层 WebGL+DOM 透视锁定合成容器、极简与圣诞冬夜微霜玻璃舞台布局样式。

VitroboxPBRStage 与 GeminiPlayer 共享相同 Props 契约。
DOM 腔体图层通过实时投影四点多边形裁切严格限制于前玻璃视窗内。

[PROTOCOL]: Update this header on change, then check AGENTS.md
