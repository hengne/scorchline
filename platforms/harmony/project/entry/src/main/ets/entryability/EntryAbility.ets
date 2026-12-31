import { UIAbility } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';

/** Fullscreen landscape window that stays awake while the game is open. */
export default class EntryAbility extends UIAbility {
  onWindowStageCreate(stage: window.WindowStage): void {
    stage.loadContent('pages/Index', (err) => {
      if (err.code) {
        return;
      }
      const w: window.Window = stage.getMainWindowSync();
      w.setWindowLayoutFullScreen(true).catch(() => {
      });
      w.setWindowSystemBarEnable([]).catch(() => {
      });
      w.setWindowKeepScreenOn(true).catch(() => {
      });
    });
  }

  onForeground(): void {
    AppStorage.setOrCreate('front', true);
  }

  onBackground(): void {
    AppStorage.setOrCreate('front', false);
  }
}
