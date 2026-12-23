import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool { true }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let ws = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: ws)
        w.backgroundColor = UIColor(named: "NenGame")
        w.rootViewController = ManGame()
        w.makeKeyAndVisible()
        window = w
    }

    func sceneWillResignActive(_ scene: UIScene) { SaoLuu.chung.ghiNgay() }
    func sceneDidEnterBackground(_ scene: UIScene) { SaoLuu.chung.ghiNgay() }
    func sceneWillEnterForeground(_ scene: UIScene) { (window?.rootViewController as? ManGame)?.trove() }
}
