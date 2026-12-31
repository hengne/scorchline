import { webview } from '@kit.ArkWeb';
import { common } from '@kit.AbilityKit';

const PAGE: string = 'https://app.scorchline.local/index.html';

@Entry
@Component
struct Index {
  private ctl: webview.WebviewController = new webview.WebviewController();
  @StorageProp('front') @Watch('onFront') front: boolean = true;

  onFront(): void {
    try {
      if (this.front) {
        this.ctl.onActive();
      } else {
        this.ctl.onInactive();
      }
    } catch (e) {
    }
  }

  /** The single page comes from rawfile, any other address gets a 404. */
  private answer(url: string): WebResourceResponse {
    const r: WebResourceResponse = new WebResourceResponse();
    const ok: boolean = url.split('?')[0] === PAGE;
    r.setResponseEncoding('utf-8');
    r.setResponseMimeType(ok ? 'text/html' : 'text/plain');
    r.setResponseData(ok ? $rawfile('index.html') : '');
    r.setResponseCode(ok ? 200 : 404);
    r.setReasonMessage(ok ? 'OK' : 'Not Found');
    r.setResponseIsReady(true);
    return r;
  }

  onBackPress(): boolean {
    this.ctl.runJavaScript('!!(window.scorchlineBack && scorchlineBack())').then((v: string) => {
      if (v !== 'true') {
        (getContext(this) as common.UIAbilityContext).moveAbilityToBackground().catch(() => {
        });
      }
    }).catch(() => {
    });
    return true;
  }

  build() {
    Column() {
      Web({ src: PAGE, controller: this.ctl })
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(false)
        .zoomAccess(false)
        .overScrollMode(OverScrollMode.NEVER)
        .mediaPlayGestureAccess(false)
        .textZoomRatio(100)
        .backgroundColor('#14150F')
        .onInterceptRequest((e) => this.answer(e.request.getRequestUrl()))
        .width('100%')
        .height('100%')
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#14150F')
    .expandSafeArea([SafeAreaType.SYSTEM, SafeAreaType.CUTOUT], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM, SafeAreaEdge.START, SafeAreaEdge.END])
  }
}
