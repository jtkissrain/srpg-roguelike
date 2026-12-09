# 我方角色立绘命名与制作规范（`public/assets/portraits/`）

本目录用于存放**我方小队成员**的角色立绘。将 ComfyUI 或手绘导出的透明底 PNG 直接放入本目录即可自动热替换（刷新页面生效，无需修改任何代码）。

> **重要隔离说明**：本目录中的图片**仅供我方单位使用**。敌方单位（包括敌方专属职业，以及敌方使用与玩家相同通用职业时）会严格从 `public/assets/portraits/enemy/` 目录读取独立的敌方立绘，**绝不会共用本目录的 PNG**。敌方立绘命名请查看 [enemy/README.md](./enemy/README.md)。

---

## 一、美术与格式规范

- **文件格式**：透明底 PNG（RGBA，32-bit）
- **标准尺寸**：`512 × 768` 像素（2:3 竖幅）
- **人物朝向**：默认**面朝右侧**（面向右侧敌军）
- **构图建议**：脚底靠近画布底部约 `94%` 高度处，左右居中，方便与战场地面脚底投影自然贴合
- **命名公式**：
  - 待机立绘（必选）：`<classId>_idle.png`
  - 攻击差分立绘（可选）：`<classId>_attack.png`
- **优雅降级（Fallback）**：
  - 未放入 `_attack.png` 时，战斗攻击会自动使用 `_idle.png` 配合前冲位移/缩放/倾斜演出；
  - 未放入 `_idle.png` 时，程序不会报错，会自动绘制写实金属风 2:3 占位立牌。

---

## 二、我方全部 28 个职业立绘命名清单（1 阶 → 2 阶 → 3 阶）

### 1. 重装盾卫系（Vanguard）
- **重铁卫士**（1 阶 · 盾战士 / `iron_vanguard`）
  - 重铁卫士待机立绘：`iron_vanguard_idle.png`
  - 重铁卫士攻击差分立绘：`iron_vanguard_attack.png`
- **圣殿巨盾骑士**（2 阶 / `tower_templar`）
  - 圣殿巨盾骑士待机立绘：`tower_templar_idle.png`
  - 圣殿巨盾骑士攻击差分立绘：`tower_templar_attack.png`
- **黎明不朽圣骑**（3 阶 · 由圣殿巨盾骑士进阶 / `dawn_paladin`）
  - 黎明不朽圣骑待机立绘：`dawn_paladin_idle.png`
  - 黎明不朽圣骑攻击差分立绘：`dawn_paladin_attack.png`
- **破城铁甲督军**（2 阶 / `dread_juggernaut`）
  - 破城铁甲督军待机立绘：`dread_juggernaut_idle.png`
  - 破城铁甲督军攻击差分立绘：`dread_juggernaut_attack.png`
- **铁壁巨像统帅**（3 阶 · 由破城铁甲督军进阶 / `siege_colossus`）
  - 铁壁巨像统帅待机立绘：`siege_colossus_idle.png`
  - 铁壁巨像统帅攻击差分立绘：`siege_colossus_attack.png`

### 2. 近战步兵系（Striker）
- **誓约剑士**（1 阶 · 剑士 / `oath_footman`）
  - 誓约剑士待机立绘：`oath_footman_idle.png`
  - 誓约剑士攻击差分立绘：`oath_footman_attack.png`
- **皇家重戟兵**（2 阶 / `halberdier`）
  - 皇家重戟兵待机立绘：`halberdier_idle.png`
  - 皇家重戟兵攻击差分立绘：`halberdier_attack.png`
- **御林龙戟统领**（3 阶 · 由皇家重戟兵进阶 / `imperial_dragoon`）
  - 御林龙戟统领待机立绘：`imperial_dragoon_idle.png`
  - 御林龙戟统领攻击差分立绘：`imperial_dragoon_attack.png`
- **绯红剑圣**（2 阶 / `swordmaster`）
  - 绯红剑圣待机立绘：`swordmaster_idle.png`
  - 绯红剑圣攻击差分立绘：`swordmaster_attack.png`
- **修罗无双剑尊**（3 阶 · 由绯红剑圣进阶 / `asura_blademaster`）
  - 修罗无双剑尊待机立绘：`asura_blademaster_idle.png`
  - 修罗无双剑尊攻击差分立绘：`asura_blademaster_attack.png`

### 3. 远程弓弩系（Ranged）
- **长弓猎手**（1 阶 · 弓箭手 / `longbowman`）
  - 长弓猎手待机立绘：`longbowman_idle.png`
  - 长弓猎手攻击差分立绘：`longbowman_attack.png`
- **重弩破甲手**（2 阶 / `arbalestier`）
  - 重弩破甲手待机立绘：`arbalestier_idle.png`
  - 重弩破甲手攻击差分立绘：`arbalestier_attack.png`
- **攻城重弩圣手**（3 阶 · 由重弩破甲手进阶 / `ballista_warden`）
  - 攻城重弩圣手待机立绘：`ballista_warden_idle.png`
  - 攻城重弩圣手攻击差分立绘：`ballista_warden_attack.png`
- **黑羽游侠队长**（2 阶 / `ranger_captain`）
  - 黑羽游侠队长待机立绘：`ranger_captain_idle.png`
  - 黑羽游侠队长攻击差分立绘：`ranger_captain_attack.png`
- **蚀月神箭统帅**（3 阶 · 由黑羽游侠队长进阶 / `eclipse_deadeye`）
  - 蚀月神箭统帅待机立绘：`eclipse_deadeye_idle.png`
  - 蚀月神箭统帅攻击差分立绘：`eclipse_deadeye_attack.png`

### 4. 秘术法师系（Arcane）
- **流浪秘术师**（1 阶 · 法师 / `hedge_mage`）
  - 流浪秘术师待机立绘：`hedge_mage_idle.png`
  - 流浪秘术师攻击差分立绘：`hedge_mage_attack.png`
- **焚城炎术士**（2 阶 / `pyromancer`）
  - 焚城炎术士待机立绘：`pyromancer_idle.png`
  - 焚城炎术士攻击差分立绘：`pyromancer_attack.png`
- **焚天大炎术师**（3 阶 · 由焚城炎术士进阶 / `solar_archmage`）
  - 焚天大炎术师待机立绘：`solar_archmage_idle.png`
  - 焚天大炎术师攻击差分立绘：`solar_archmage_attack.png`
- **幽冥咒术师**（2 阶 / `hex_weaver`）
  - 幽冥咒术师待机立绘：`hex_weaver_idle.png`
  - 幽冥咒术师攻击差分立绘：`hex_weaver_attack.png`
- **深渊灾厄尊主**（3 阶 · 由幽冥咒术师进阶 / `void_sovereign`）
  - 深渊灾厄尊主待机立绘：`void_sovereign_idle.png`
  - 深渊灾厄尊主攻击差分立绘：`void_sovereign_attack.png`

### 5. 圣职辅助系（Support）
- **圣堂修女**（1 阶 · 治疗修女 / `acolyte`）
  - 圣堂修女待机立绘：`acolyte_idle.png`
  - 圣堂修女攻击差分立绘：`acolyte_attack.png`
- **大教堂圣愈牧师**（2 阶 / `battle_cleric`）
  - 大教堂圣愈牧师待机立绘：`battle_cleric_idle.png`
  - 大教堂圣愈牧师攻击差分立绘：`battle_cleric_attack.png`
- **大圣堂炽天大主教**（3 阶 · 由大教堂圣愈牧师进阶 / `seraph_archbishop`）
  - 大圣堂炽天大主教待机立绘：`seraph_archbishop_idle.png`
  - 大圣堂炽天大主教攻击差分立绘：`seraph_archbishop_attack.png`
- **铁誓审判官**（2 阶 / `inquisitor`）
  - 铁誓审判官待机立绘：`inquisitor_idle.png`
  - 铁誓审判官攻击差分立绘：`inquisitor_attack.png`
- **铁誓大审判长**（3 阶 · 由铁誓审判官进阶 / `grand_inquisitor`）
  - 铁誓大审判长待机立绘：`grand_inquisitor_idle.png`
  - 铁誓大审判长攻击差分立绘：`grand_inquisitor_attack.png`

### 6. 冲锋骑兵系（Cavalry）
- **铁骑见习枪兵**（1 阶 · 轻骑兵 / `squire_cavalier`）
  - 铁骑见习枪兵待机立绘：`squire_cavalier_idle.png`
  - 铁骑见习枪兵攻击差分立绘：`squire_cavalier_attack.png`
- **黑曜重骑兵**（2 阶 / `black_lancer`）
  - 黑曜重骑兵待机立绘：`black_lancer_idle.png`
  - 黑曜重骑兵攻击差分立绘：`black_lancer_attack.png`
- **黑曜苍穹铁骑皇**（3 阶 · 由黑曜重骑兵进阶 / `abyss_cataphract`）
  - 黑曜苍穹铁骑皇待机立绘：`abyss_cataphract_idle.png`
  - 黑曜苍穹铁骑皇攻击差分立绘：`abyss_cataphract_attack.png`

---

## 三、新增自定义职业时的立绘命名

后续如果在 `src/data/classes/playerClasses.ts` 中新增职业（假设 `id` 为 `dragon_knight`）：
- 将我方待机立绘命名为：`public/assets/portraits/dragon_knight_idle.png`
- 将我方攻击差分命名为：`public/assets/portraits/dragon_knight_attack.png`
- 敌方若也使用该通用职业，则单独放到：`public/assets/portraits/enemy/dragon_knight_idle.png`（与 `dragon_knight_attack.png`）
