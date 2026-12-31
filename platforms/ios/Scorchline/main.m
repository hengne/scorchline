// Fullscreen landscape WKWebView around the bundled, fully offline game page.
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

@protocol CSAudioSessionObject
- (BOOL)setCategory:(NSString *)category error:(NSError **)error;
- (BOOL)setActive:(BOOL)active error:(NSError **)error;
@end
@protocol CSAudioSession
+ (id<CSAudioSessionObject>)sharedInstance;
@end

@interface PageHandler : NSObject <WKURLSchemeHandler>
@end
@implementation PageHandler
- (void)webView:(WKWebView *)webView startURLSchemeTask:(id<WKURLSchemeTask>)task {
    NSURL *url = task.request.URL;
    NSData *data = [url.path isEqualToString:@"/index.html"] ? [NSData dataWithContentsOfFile:[[NSBundle mainBundle] pathForResource:@"index" ofType:@"html"]] : nil;
    NSHTTPURLResponse *r = [[NSHTTPURLResponse alloc] initWithURL:url statusCode:data ? 200 : 404 HTTPVersion:@"HTTP/1.1" headerFields:@{ @"Content-Type" : @"text/html; charset=utf-8" }];
    [task didReceiveResponse:r];
    if (data) [task didReceiveData:data];
    [task didFinish];
}
- (void)webView:(WKWebView *)webView stopURLSchemeTask:(id<WKURLSchemeTask>)task {
}
@end

@interface GameController : UIViewController <WKNavigationDelegate>
@property(nonatomic, strong) WKWebView *web;
@end
@implementation GameController
- (void)loadView {
    WKWebViewConfiguration *c = [[WKWebViewConfiguration alloc] init];
    c.allowsInlineMediaPlayback = YES;
    c.mediaTypesRequiringUserActionForPlayback = 0;
    [c setURLSchemeHandler:[[PageHandler alloc] init] forURLScheme:@"scorchline"];
    WKWebView *w = [[WKWebView alloc] initWithFrame:[UIScreen mainScreen].bounds configuration:c];
    UIColor *ink = [UIColor colorWithRed:0.078 green:0.082 blue:0.059 alpha:1];
    w.opaque = NO;
    w.backgroundColor = ink;
    w.scrollView.backgroundColor = ink;
    w.scrollView.scrollEnabled = NO;
    w.scrollView.bounces = NO;
    w.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    w.navigationDelegate = self;
    self.web = w;
    self.view = w;
}
- (void)viewDidLoad {
    [super viewDidLoad];
    [self open];
}
- (void)open {
    [self.web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"scorchline://app/index.html"]]];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView { // iOS killed the page in the background
    [self open];
}
- (BOOL)prefersStatusBarHidden {
    return YES;
}
- (BOOL)prefersHomeIndicatorAutoHidden {
    return NO; // the edge deferral below needs the indicator
}
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures {
    return UIRectEdgeAll;
}
- (UIInterfaceOrientationMask)supportedInterfaceOrientations {
    return UIInterfaceOrientationMaskLandscape;
}
@end

// Apps built with recent iOS SDKs must use the scene life cycle; Info.plist names this class in UIApplicationSceneManifest.
@interface SceneDelegate : UIResponder <UIWindowSceneDelegate>
@property(nonatomic, strong) UIWindow *window;
@end
@implementation SceneDelegate
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    self.window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window.rootViewController = [[GameController alloc] init];
    [self.window makeKeyAndVisible];
}
- (void)sceneWillResignActive:(UIScene *)scene { // a call, Control Center or the app switcher: pause the match
    GameController *g = (GameController *)self.window.rootViewController;
    [g.web evaluateJavaScript:@"window.scorchlinePause && scorchlinePause()" completionHandler:nil];
}
@end

@interface AppDelegate : UIResponder <UIApplicationDelegate>
@end
@implementation AppDelegate
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options {
    Class<CSAudioSession> audio = (Class<CSAudioSession>)NSClassFromString(@"AVAudioSession"); // sound also with the mute switch on
    id<CSAudioSessionObject> session = [audio sharedInstance];
    [session setCategory:@"AVAudioSessionCategoryPlayback" error:nil];
    [session setActive:YES error:nil];
    application.idleTimerDisabled = YES;
    return YES;
}
@end

int main(int argc, char *argv[]) {
    @autoreleasepool {
        return UIApplicationMain(argc, argv, nil, NSStringFromClass([AppDelegate class]));
    }
}
