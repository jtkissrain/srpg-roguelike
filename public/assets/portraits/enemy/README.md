# 敌方角色立绘命名与制作规范（`public/assets/portraits/enemy/`）

本目录用于存放**所有敌方单位**的专属立绘，包含：
1. **敌方专属且不可转职职业**（12 个）
2. **敌方使用通用职业时的独立立绘**（17 个，即使职业与玩家相同，也必须在本目录放单独的敌方 PNG，绝不与我方目录混用）

---

## 一、美术与格式规范

- **文件格式**：透明底 PNG（RGBA，32-bit）
- **标准尺寸**：`512 × 768` 像素（2:3 竖幅）
- **人物朝向**：**同样默认面朝右侧**（不需要手动左右镜像！游戏切入横版战斗舞台和大地图敌方棋子时，PixiJS 会自动对敌方执行 `scale.x = -1` 水平翻转朝向左侧）
- **构图建议**：脚底靠近画布底部约 `94%` 高度处，左右居中
- **命名公式**：
  - 待机立绘（必选）：`<classId>_idle.png`
  - 攻击差分立绘（可选）：`<classId>_attack.png`
- **优雅降级（Fallback）**：
  - 某敌方职业未放入 `_attack.png` 时，自动复用本目录下同职业的 `_idle.png` 配合前冲/缩放演出；
  - 未放入 `_idle.png` 时，程序不会报错，自动显示该职业对应的 2:3 写实金属占位立牌（**不会**串用玩家目录中的真人 PNG）。

---

## 二、敌方专属职业立绘命名清单（12 个 · 不可转职）

### 1. 一阶敌方专属兵种（Tier 1）
- **灰烬劫掠兵**（近战匪徒 / `raider_bandit`）
  - 灰烬劫掠兵待机立绘：`raider_bandit_idle.png`
  - 灰烬劫掠兵攻击差分立绘：`raider_bandit_attack.png`
- **白骨重盾卫**（亡灵盾卫 / `bone_pikeman`）
  - 白骨重盾卫待机立绘：`bone_pikeman_idle.png`
  - 白骨重盾卫攻击差分立绘：`bone_pikeman_attack.png`
- **荒原盗猎弩手**（远程弩手 / `poacher_crossbow`）
  - 荒原盗猎弩手待机立绘：`poacher_crossbow_idle.png`
  - 荒原盗猎弩手攻击差分立绘：`poacher_crossbow_attack.png`
- **瘟疫炼金术士**（毒雾术士 / `plague_alchemist`）
  - 瘟疫炼金术士待机立绘：`plague_alchemist_idle.png`
  - 瘟疫炼金术士攻击差分立绘：`plague_alchemist_attack.png`
- **异端布道者**（黑暗牧师 / `heretic_preacher`）
  - 异端布道者待机立绘：`heretic_preacher_idle.png`
  - 异端布道者攻击差分立绘：`heretic_preacher_attack.png`
- **黑鸦轻骑兵**（劫掠骑兵 / `dread_outrider`）
  - 黑鸦轻骑兵待机立绘：`dread_outrider_idle.png`
  - 黑鸦轻骑兵攻击差分立绘：`dread_outrider_attack.png`

### 2. 二阶敌方精锐兵种（Tier 2）
- **血月邪教秘师**（黑暗诅咒法师 / `cult_arcanist`）
  - 血月邪教秘师待机立绘：`cult_arcanist_idle.png`
  - 血月邪教秘师攻击差分立绘：`cult_arcanist_attack.png`
- **灰烬处刑官**（重甲巨斧处刑者 / `ash_executioner`）
  - 灰烬处刑官待机立绘：`ash_executioner_idle.png`
  - 灰烬处刑官攻击差分立绘：`ash_executioner_attack.png`
- **陵墓黑骑士**（亡灵重装黑骑士 / `grave_knight`）
  - 陵墓黑骑士待机立绘：`grave_knight_idle.png`
  - 陵墓黑骑士攻击差分立绘：`grave_knight_attack.png`
- **猩红狙杀手**（精锐箭雨射手 / `blood_archer`）
  - 猩红狙杀手待机立绘：`blood_archer_idle.png`
  - 猩红狙杀手攻击差分立绘：`blood_archer_attack.png`

### 3. 三阶敌方 Boss 统帅（Tier 3 Boss）
- **猩红铁冠督军**（第一幕 / 统帅 Boss / `crimson_warlord`）
  - 猩红铁冠督军待机立绘：`crimson_warlord_idle.png`
  - 猩红铁冠督军攻击差分立绘：`crimson_warlord_attack.png`
- **枯骨大领主**（第二幕 / 亡灵巫妖 Boss / `lich_archon`）
  - 枯骨大领主待机立绘：`lich_archon_idle.png`
  - 枯骨大领主攻击差分立绘：`lich_archon_attack.png`

---

## 三、敌方使用通用职业时的独立立绘命名清单（17 个）

当敌方部队中出现与玩家通用的职业时，游戏会从**本目录**加载以下独立的敌方 PNG（例如暗黑配色/敌军涂装版本），与我方 `portraits/` 中的同名文件互不干扰：

### 1. 重装盾卫系
- **敌方重铁卫士**（盾战士 / `iron_vanguard`）
  - 敌方重铁卫士待机立绘：`iron_vanguard_idle.png`
  - 敌方重铁卫士攻击差分立绘：`iron_vanguard_attack.png`
- **敌方圣殿巨盾骑士**（`tower_templar`）
  - 敌方圣殿巨盾骑士待机立绘：`tower_templar_idle.png`
  - 敌方圣殿巨盾骑士攻击差分立绘：`tower_templar_attack.png`
- **敌方破城铁甲督军**（`dread_juggernaut`）
  - 敌方破城铁甲督军待机立绘：`dread_juggernaut_idle.png`
  - 敌方破城铁甲督军攻击差分立绘：`dread_juggernaut_attack.png`

### 2. 近战步兵系
- **敌方誓约剑士**（`oath_footman`）
  - 敌方誓约剑士待机立绘：`oath_footman_idle.png`
  - 敌方誓约剑士攻击差分立绘：`oath_footman_attack.png`
- **敌方皇家重戟兵**（`halberdier`）
  - 敌方皇家重戟兵待机立绘：`halberdier_idle.png`
  - 敌方皇家重戟兵攻击差分立绘：`halberdier_attack.png`
- **敌方绯红剑圣**（`swordmaster`）
  - 敌方绯红剑圣待机立绘：`swordmaster_idle.png`
  - 敌方绯红剑圣攻击差分立绘：`swordmaster_attack.png`

### 3. 远程弓弩系
- **敌方长弓猎手**（`longbowman`）
  - 敌方长弓猎手待机立绘：`longbowman_idle.png`
  - 敌方长弓猎手攻击差分立绘：`longbowman_attack.png`
- **敌方重弩破甲手**（`arbalestier`）
  - 敌方重弩破甲手待机立绘：`arbalestier_idle.png`
  - 敌方重弩破甲手攻击差分立绘：`arbalestier_attack.png`
- **敌方黑羽游侠队长**（`ranger_captain`）
  - 敌方黑羽游侠队长待机立绘：`ranger_captain_idle.png`
  - 敌方黑羽游侠队长攻击差分立绘：`ranger_captain_attack.png`

### 4. 秘术法师系
- **敌方流浪秘术师**（`hedge_mage`）
  - 敌方流浪秘术师待机立绘：`hedge_mage_idle.png`
  - 敌方流浪秘术师攻击差分立绘：`hedge_mage_attack.png`
- **敌方焚城炎术士**（`pyromancer`）
  - 敌方焚城炎术士待机立绘：`pyromancer_idle.png`
  - 敌方焚城炎术士攻击差分立绘：`pyromancer_attack.png`
- **敌方幽冥咒术师**（`hex_weaver`）
  - 敌方幽冥咒术师待机立绘：`hex_weaver_idle.png`
  - 敌方幽冥咒术师攻击差分立绘：`hex_weaver_attack.png`

### 5. 圣职辅助系
- **敌方圣堂修女**（`acolyte`）
  - 敌方圣堂修女待机立绘：`acolyte_idle.png`
  - 敌方圣堂修女攻击差分立绘：`acolyte_attack.png`
- **敌方大教堂圣愈牧师**（`battle_cleric`）
  - 敌方大教堂圣愈牧师待机立绘：`battle_cleric_idle.png`
  - 敌方大教堂圣愈牧师攻击差分立绘：`battle_cleric_attack.png`
- **敌方铁誓审判官**（`inquisitor`）
  - 敌方铁誓审判官待机立绘：`inquisitor_idle.png`
  - 敌方铁誓审判官攻击差分立绘：`inquisitor_attack.png`

### 6. 冲锋骑兵系
- **敌方铁骑见习枪兵**（`squire_cavalier`）
  - 敌方铁骑见习枪兵待机立绘：`squire_cavalier_idle.png`
  - 敌方铁骑见习枪兵攻击差分立绘：`squire_cavalier_attack.png`
- **敌方黑曜重骑兵**（`black_lancer`）
  - 敌方黑曜重骑兵待机立绘：`black_lancer_idle.png`
  - 敌方黑曜重骑兵攻击差分立绘：`black_lancer_attack.png`

### 7. 敌方使用三阶终极通用职业时的独立立绘（11 个，炼狱血月高难或自定义关卡使用）
- **敌方黎明不朽圣骑**（`dawn_paladin`）：`dawn_paladin_idle.png` / `dawn_paladin_attack.png`
- **敌方铁壁巨像统帅**（`siege_colossus`）：`siege_colossus_idle.png` / `siege_colossus_attack.png`
- **敌方御林龙戟统领**（`imperial_dragoon`）：`imperial_dragoon_idle.png` / `imperial_dragoon_attack.png`
- **敌方修罗无双剑尊**（`asura_blademaster`）：`asura_blademaster_idle.png` / `asura_blademaster_attack.png`
- **敌方攻城重弩圣手**（`ballista_warden`）：`ballista_warden_idle.png` / `ballista_warden_attack.png`
- **敌方蚀月神箭统帅**（`eclipse_deadeye`）：`eclipse_deadeye_idle.png` / `eclipse_deadeye_attack.png`
- **敌方焚天大炎术师**（`solar_archmage`）：`solar_archmage_idle.png` / `solar_archmage_attack.png`
- **敌方深渊灾厄尊主**（`void_sovereign`）：`void_sovereign_idle.png` / `void_sovereign_attack.png`
- **敌方大圣堂炽天大主教**（`seraph_archbishop`）：`seraph_archbishop_idle.png` / `seraph_archbishop_attack.png`
- **敌方铁誓大审判长**（`grand_inquisitor`）：`grand_inquisitor_idle.png` / `grand_inquisitor_attack.png`
- **敌方黑曜苍穹铁骑皇**（`abyss_cataphract`）：`abyss_cataphract_idle.png` / `abyss_cataphract_attack.png`

---

## 四、新增自定义敌方职业时的立绘命名

后续如果在 `src/data/classes/enemyClasses.ts` 中新增敌方专属职业（假设 `id` 为 `bone_dragon_knight`），只需在本目录放入：
- 待机立绘：`bone_dragon_knight_idle.png`
- 攻击差分立绘（可选）：`bone_dragon_knight_attack.png`
