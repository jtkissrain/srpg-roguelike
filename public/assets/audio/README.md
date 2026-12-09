# 音乐与音效目录 (`public/assets/audio/`)

音频引擎（`src/audio/soundEngine.ts`）已全面接入并内置暗黑中世纪 Web Audio 合成器：
- **未放入外部文件时**：自动播放程序化合成的暗黑中世纪 BGM 与砍击/重击/弓箭/法术/盾挡/治疗/阵亡/转职音效。
- **放入外部音频文件后**：自动优先热替换播放对应真实音频（支持在游戏内「系统菜单」调节 BGM / SFX 音量与一键静音）。

## 文件命名清单（推荐 `.ogg` 格式）
- 背景音乐（BGM）：
  - `bgm_title.ogg` — 主菜单
  - `bgm_campaign.ogg` — 战役路线图与营地/商会
  - `bgm_tactical.ogg` — 战棋大地图
  - `bgm_battle.ogg` — 3×3 横版自动战斗
  - `bgm_boss.ogg` — 关隘 Boss 战
- 战斗音效（SFX）：
  - `sfx_slash.ogg` — 刀剑斩击
  - `sfx_heavy_impact.ogg` — 重击 / 暴击轰鸣
  - `sfx_arrow.ogg` — 弓箭 / 重弩发射
  - `sfx_spell.ogg` — 火焰 / 暗影法术
  - `sfx_guard.ogg` — 铁壁援护盾挡
  - `sfx_heal.ogg` — 圣光治疗
