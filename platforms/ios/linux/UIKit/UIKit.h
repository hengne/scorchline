// Minimal declarations so that main.m also compiles on Linux without Apple's SDK. Xcode uses the real headers instead.
#pragma once
typedef signed char SChar_; typedef _Bool BOOL; typedef long NSInteger; typedef unsigned long NSUInteger; typedef double CGFloat;
#define YES ((BOOL)1)
#define NO ((BOOL)0)
#define nil __null_ptr_
#define __null_ptr_ ((void *)0)
typedef struct { CGFloat x, y; } CGPoint; typedef struct { CGFloat width, height; } CGSize; typedef struct { CGPoint origin; CGSize size; } CGRect;
@class NSString, NSError, NSURL, NSURLRequest, NSData, NSDictionary, UIColor, UIWindow, UIScrollView, UIView;
@protocol NSObject
@end
__attribute__((objc_root_class)) @interface NSObject <NSObject>
+ (instancetype)alloc;
+ (Class)class;
- (instancetype)init;
@end
@protocol NSCopying
@end
@interface NSString : NSObject <NSCopying>
- (BOOL)isEqualToString:(NSString *)s;
@end
@interface NSConstantString : NSString
@end
@interface NSDictionary : NSObject
+ (instancetype)dictionaryWithObjects:(const id[])o forKeys:(const id<NSCopying>[])k count:(NSUInteger)n;
@end
@interface NSURL : NSObject
+ (instancetype)URLWithString:(NSString *)s;
@property(readonly, copy) NSString *path;
@end
@interface NSURLRequest : NSObject
+ (instancetype)requestWithURL:(NSURL *)u;
@property(readonly, copy) NSURL *URL;
@end
@interface NSURLResponse : NSObject
@end
@interface NSHTTPURLResponse : NSURLResponse
- (instancetype)initWithURL:(NSURL *)u statusCode:(NSInteger)c HTTPVersion:(NSString *)v headerFields:(NSDictionary *)h;
@end
@interface NSData : NSObject
+ (instancetype)dataWithContentsOfFile:(NSString *)p;
@end
@interface NSBundle : NSObject
+ (NSBundle *)mainBundle;
- (NSString *)pathForResource:(NSString *)n ofType:(NSString *)t;
@end
extern Class NSClassFromString(NSString *);
extern NSString *NSStringFromClass(Class);
@interface UIColor : NSObject
+ (UIColor *)colorWithRed:(CGFloat)r green:(CGFloat)g blue:(CGFloat)b alpha:(CGFloat)a;
@end
@interface UIScreen : NSObject
+ (UIScreen *)mainScreen;
@property(readonly) CGRect bounds;
@end
@interface UIResponder : NSObject
@end
@interface UIView : UIResponder
- (instancetype)initWithFrame:(CGRect)f;
@property(nonatomic, getter=isOpaque) BOOL opaque;
@property(nonatomic, copy) UIColor *backgroundColor;
@end
typedef NSInteger UIScrollViewContentInsetAdjustmentBehavior;
enum { UIScrollViewContentInsetAdjustmentNever = 2 };
@interface UIScrollView : UIView
@property(nonatomic, getter=isScrollEnabled) BOOL scrollEnabled;
@property(nonatomic) BOOL bounces;
@property(nonatomic) UIScrollViewContentInsetAdjustmentBehavior contentInsetAdjustmentBehavior;
@end
typedef NSUInteger UIRectEdge; enum { UIRectEdgeAll = 15 };
typedef NSUInteger UIInterfaceOrientationMask; enum { UIInterfaceOrientationMaskLandscape = (1 << 3) | (1 << 4) };
@interface UIViewController : UIResponder
@property(nonatomic, strong) UIView *view;
- (void)viewDidLoad;
@end
@interface UIScene : UIResponder
@end
@interface UIWindowScene : UIScene
@end
@interface UISceneSession : NSObject
@end
@interface UISceneConnectionOptions : NSObject
@end
@protocol UISceneDelegate <NSObject>
@end
@protocol UIWindowSceneDelegate <UISceneDelegate>
@end
@interface UIWindow : UIView
- (instancetype)initWithWindowScene:(UIWindowScene *)s;
@property(nonatomic, strong) UIViewController *rootViewController;
- (void)makeKeyAndVisible;
@end
@interface UIApplication : UIResponder
@property(nonatomic, getter=isIdleTimerDisabled) BOOL idleTimerDisabled;
@end
@protocol UIApplicationDelegate <NSObject>
@end
extern int UIApplicationMain(int, char **, NSString *, NSString *);
