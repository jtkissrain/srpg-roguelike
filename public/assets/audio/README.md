# 音乐与音效预留目录 (`public/assets/audio/`)

对应清单位于 `src/data/assets.ts` 中的 `AUDIO_ASSETS`。
- 推荐格式：`.ogg`（或 `.mp3`，若改后缀同步更新 `src/data/assets.ts` 路径即可）。
- 背景音乐（BGM）：`bgm_title.ogg`、`bgm_campaign.ogg`、`bgm_tactical.ogg`、`bgm_battle.ogg`、`bgm_boss.ogg`
- 战斗音效（SFX）：`sfx_slash.ogg`、`sfx_heavy_impact.ogg`、`sfx_arrow.ogg`、`sfx_spell.ogg`、`sfx_guard.ogg`、`sfx_heal.ogg`
- 注：当前仅完成了音频资源清单预留，如需自动播放 BGM/SFX 与音量控制，可随时接入 Web Audio / Howler 音频播放器模块。
