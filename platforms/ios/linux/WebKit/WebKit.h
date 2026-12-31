#pragma once
#import <UIKit/UIKit.h>
@class WKWebView;
@protocol WKURLSchemeTask <NSObject>
@property(nonatomic, readonly, copy) NSURLRequest *request;
- (void)didReceiveResponse:(NSURLResponse *)r;
- (void)didReceiveData:(NSData *)d;
- (void)didFinish;
@end
@protocol WKURLSchemeHandler <NSObject>
- (void)webView:(WKWebView *)w startURLSchemeTask:(id<WKURLSchemeTask>)t;
- (void)webView:(WKWebView *)w stopURLSchemeTask:(id<WKURLSchemeTask>)t;
@end
@protocol WKNavigationDelegate <NSObject>
@end
@interface WKWebViewConfiguration : NSObject
@property(nonatomic) BOOL allowsInlineMediaPlayback;
@property(nonatomic) NSUInteger mediaTypesRequiringUserActionForPlayback;
- (void)setURLSchemeHandler:(id<WKURLSchemeHandler>)h forURLScheme:(NSString *)s;
@end
@interface WKWebView : UIView
- (instancetype)initWithFrame:(CGRect)f configuration:(WKWebViewConfiguration *)c;
@property(nonatomic, readonly, strong) UIScrollView *scrollView;
@property(nonatomic, weak) id<WKNavigationDelegate> navigationDelegate;
- (id)loadRequest:(NSURLRequest *)r;
- (void)evaluateJavaScript:(NSString *)js completionHandler:(void (^)(id, NSError *))h;
@end
