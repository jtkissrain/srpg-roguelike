import React, { useEffect } from 'react';
import { Power, RotateCcw, Settings } from 'lucide-react';
import { useGameStore } from './store/gameStore';
import { TitleScreen } from './components/TitleScreen';
import { CampaignMapView } from './components/CampaignMapView';
import { TacticalView } from './components/TacticalView';
import {
  CampView,
  EndScreenView,
  EventView,
  MerchantView,
  ShrineView,
  VictoryRewardView,
} from './components/NonCombatViews';
import { BarracksModal } from './components/BarracksModal';
import { CodexModal } from './components/CodexModal';
import { FeatsModal } from './components/FeatsModal';
import { UnitDetailModal } from './components/UnitDetailModal';
import { SystemMenuModal } from './components/SystemMenuModal';
import { LocalWorkshopModal } from './workshopBridge';
import { StoryDialogModal } from './components/StoryModal';
import { soundEngine } from './audio/soundEngine';

export const App: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const activeStoryDialog = useGameStore((s) => s.activeStoryDialog);
  const closeStoryDialog = useGameStore((s) => s.closeStoryDialog);
  const showBarracks = useGameStore((s) => s.showBarracks);
  const showCodex = useGameStore((s) => s.showCodex);
  const showFeats = useGameStore((s) => s.showFeats);
  const showSystemMenu = useGameStore((s) => s.showSystemMenu);
  const showStageEditor = useGameStore((s) => s.showStageEditor);
  const exitedGame = useGameStore((s) => s.exitedGame);
  const setShowSystemMenu = useGameStore((s) => s.setShowSystemMenu);
  const setShowBarracks = useGameStore((s) => s.setShowBarracks);
  const setShowCodex = useGameStore((s) => s.setShowCodex);
  const setShowFeats = useGameStore((s) => s.setShowFeats);
  const setShowStageEditor = useGameStore((s) => s.setShowStageEditor);
  const reenterFromExit = useGameStore((s) => s.reenterFromExit);
  const inspectedUnitId = useGameStore((s) => s.inspectedUnitId);
  const setInspectedUnitId = useGameStore((s) => s.setInspectedUnitId);
  const pendingPromotionUnitIds = useGameStore((s) => s.pendingPromotionUnitIds);
  const dismissPromotionPopup = useGameStore((s) => s.dismissPromotionPopup);
  const units = useGameStore((s) => s.units);
  const tacticalMap = useGameStore((s) => s.tacticalMap);
  const pendingMoveUndo = useGameStore((s) => s.pendingMoveUndo);
  const undoSelectedSquadMove = useGameStore((s) => s.undoSelectedSquadMove);
  const activeBattleResult = useGameStore((s) => s.activeBattleResult);
  const bgmVolume = useGameStore((s) => s.bgmVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const audioMuted = useGameStore((s) => s.audioMuted);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const clearToast = useGameStore((s) => s.clearToast);

  // Sync audio volume & automatic contextual BGM switching
  useEffect(() => {
    soundEngine.configure({ bgmVolume, sfxVolume, muted: audioMuted });
  }, [bgmVolume, sfxVolume, audioMuted]);

  useEffect(() => {
    if (exitedGame) {
      soundEngine.stopBgm();
      return;
    }
    if (activeBattleResult) {
      soundEngine.playBgm(tacticalMap?.nodeType === 'boss' ? 'boss' : 'battle');
    } else if (screen === 'tactical') {
      soundEngine.playBgm(tacticalMap?.nodeType === 'boss' ? 'boss' : 'tactical');
    } else if (screen === 'title') {
      soundEngine.playBgm('title');
    } else {
      soundEngine.playBgm('campaign');
    }
  }, [screen, activeBattleResult, tacticalMap?.nodeType, exitedGame]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => clearToast(), 3200);
    return () => clearTimeout(t);
  }, [toastMessage, clearToast]);

  // Global ESC shortcut: close top-most modal or toggle System Menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (exitedGame) return;
      if (inspectedUnitId) {
        setInspectedUnitId(null);
      } else if (activeStoryDialog) {
        closeStoryDialog();
      } else if (showStageEditor) {
        setShowStageEditor(false);
      } else if (showCodex) {
        setShowCodex(false);
      } else if (showFeats) {
        setShowFeats(false);
      } else if (showBarracks) {
        setShowBarracks(false);
      } else if (showSystemMenu) {
        setShowSystemMenu(false);
      } else if (pendingMoveUndo) {
        undoSelectedSquadMove();
      } else if (screen !== 'title') {
        setShowSystemMenu(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    exitedGame,
    inspectedUnitId,
    activeStoryDialog,
    showStageEditor,
    showCodex,
    showFeats,
    showBarracks,
    showSystemMenu,
    pendingMoveUndo,
    screen,
    setInspectedUnitId,
    closeStoryDialog,
    setShowStageEditor,
    setShowCodex,
    setShowFeats,
    setShowBarracks,
    setShowSystemMenu,
    undoSelectedSquadMove,
  ]);

  const autoPromoUnitId =
    !inspectedUnitId && !activeBattleResult && !activeStoryDialog && !exitedGame
      ? pendingPromotionUnitIds.find((id) => Boolean(units[id])) ?? null
      : null;

  const activeModalUnitId = inspectedUnitId ?? autoPromoUnitId;
  const isAutoPromotionAlert = !inspectedUnitId && Boolean(autoPromoUnitId);

  const inspectedUnit = activeModalUnitId
    ? units[activeModalUnitId] ?? tacticalMap?.enemyUnits[activeModalUnitId] ?? null
    : null;
  const inspectedIsPlayer = Boolean(activeModalUnitId && units[activeModalUnitId]);

  const showFloatingSystemBtn =
    !exitedGame &&
    (screen === 'camp' ||
      screen === 'merchant' ||
      screen === 'shrine' ||
      screen === 'event' ||
      screen === 'victory_reward');

  if (exitedGame) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#080706] p-6 select-none">
        <div className="panel-parchment rounded-lg p-9 w-[460px] max-w-[92vw] text-center">
          <Power className="w-12 h-12 text-[#d4af37] mx-auto mb-3" />
          <div className="text-xs uppercase tracking-[0.26em] text-[#b39864] font-display">
            SAFE EXIT · SESSION CLOSED
          </div>
          <h2 className="text-2xl font-bold text-[#f6ebd4] mt-2">
            已安全保存进度并退出游戏
          </h2>
          <p className="text-xs text-[#bcae96] mt-2.5 mb-6 leading-relaxed">
            您的远征存档已自动保存至本地浏览器存储。现在可以安全关闭此页面，或随时重新回到铁誓战纪。
          </p>
          <button
            onClick={reenterFromExit}
            className="btn-gold px-6 py-2.5 rounded text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>重新进入主菜单</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden relative select-none">
      {screen === 'title' && <TitleScreen />}
      {screen === 'campaign' && <CampaignMapView />}
      {screen === 'tactical' && <TacticalView />}
      {screen === 'camp' && <CampView />}
      {screen === 'merchant' && <MerchantView />}
      {screen === 'shrine' && <ShrineView />}
      {screen === 'event' && <EventView />}
      {screen === 'victory_reward' && <VictoryRewardView />}
      {screen === 'campaign_victory' && <EndScreenView victory />}
      {screen === 'game_over' && <EndScreenView victory={false} />}

      {/* Floating System Menu button on Camp / Merchant / Shrine / Reward screens */}
      {showFloatingSystemBtn && (
        <button
          onClick={() => setShowSystemMenu(true)}
          className="fixed top-4 right-5 z-30 btn-iron px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          title="系统菜单 (Esc)"
        >
          <Settings className="w-4 h-4 text-[#d4af37]" />
          <span>系统菜单</span>
        </button>
      )}

      {activeStoryDialog && <StoryDialogModal />}
      {showBarracks && <BarracksModal />}
      {showCodex && <CodexModal />}
      {showFeats && <FeatsModal />}
      {showSystemMenu && <SystemMenuModal />}
      {showStageEditor && LocalWorkshopModal && <LocalWorkshopModal />}
      {inspectedUnit && (
        <UnitDetailModal
          unit={inspectedUnit}
          faction={inspectedIsPlayer ? 'player' : 'enemy'}
          canPromote={inspectedIsPlayer && (!tacticalMap || isAutoPromotionAlert)}
          canEditProfile={inspectedIsPlayer}
          isPromotionAlert={isAutoPromotionAlert}
          onClose={() => {
            if (isAutoPromotionAlert && autoPromoUnitId) {
              dismissPromotionPopup(autoPromoUnitId);
            } else {
              setInspectedUnitId(null);
            }
          }}
        />
      )}

      {/* Global Medieval Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] panel-parchment border-[#d4af37] px-6 py-2.5 rounded shadow-2xl text-sm text-[#fff1d0] font-semibold pointer-events-none">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default App;
