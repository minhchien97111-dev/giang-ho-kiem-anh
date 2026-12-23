import UIKit
import WebKit

/// Màn hình duy nhất của ứng dụng: trang game phủ kín màn. Game tự tải về máy ở lần mở đầu, sau đó chơi không cần mạng,
/// có bản mới thì hiện nút "Có bản mới · Cập nhật" như bản web, không phải cài lại ứng dụng.
final class ManGame: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    static let diaChi = URL(string: "https://minhchien97111-dev.github.io/giang-ho-kiem-anh/")!

    private var web: WKWebView!
    private let che = UIView()
    private let loi = UILabel()
    private let thuLai = UIButton(type: .system)
    private let xoay = UIActivityIndicatorView(style: .large)
    private var dangLoi = false
    private let rungNhe = UIImpactFeedbackGenerator(style: .light)
    private let rungVua = UIImpactFeedbackGenerator(style: .medium)
    private let rungManh = UIImpactFeedbackGenerator(style: .heavy)

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        let nen = UIColor(named: "NenGame") ?? .black
        view.backgroundColor = nen

        let c = WKWebViewConfiguration()
        c.limitsNavigationsToAppBoundDomains = true
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.userContentController.add(NguoiNghe(self), name: "may")
        web = WKWebView(frame: view.bounds, configuration: c)
        napCauNoi()
        // Không ghi "iPhone" trong tên trình duyệt: game khỏi phát phim câm để giữ sáng màn hình, ứng dụng tự giữ
        web.customUserAgent = "Mozilla/5.0 (GiangHoKiemAnh) AppleWebKit/605.1.15 (KHTML, like Gecko)"
        web.navigationDelegate = self
        web.allowsLinkPreview = false
        web.isOpaque = false
        web.backgroundColor = nen
        web.scrollView.backgroundColor = nen
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.scrollView.showsVerticalScrollIndicator = false
        phuKin(web)
        dungManChe(nen)
        mo()
    }

    private func phuKin(_ v: UIView) {
        v.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(v)
        NSLayoutConstraint.activate([
            v.topAnchor.constraint(equalTo: view.topAnchor), v.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            v.leadingAnchor.constraint(equalTo: view.leadingAnchor), v.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
    }

    /// Màn che lúc đang mở, và lúc không mở được thì hiện lý do kèm nút thử lại
    private func dungManChe(_ nen: UIColor) {
        che.backgroundColor = nen
        phuKin(che)
        loi.numberOfLines = 0
        loi.textAlignment = .center
        loi.textColor = .white
        loi.font = .systemFont(ofSize: 17, weight: .semibold)
        thuLai.setTitle("Thử lại", for: .normal)
        thuLai.titleLabel?.font = .systemFont(ofSize: 19, weight: .bold)
        thuLai.setTitleColor(UIColor(red: 1, green: 0.82, blue: 0.42, alpha: 1), for: .normal)
        thuLai.addTarget(self, action: #selector(mo), for: .touchUpInside)
        xoay.color = .white
        let cot = UIStackView(arrangedSubviews: [xoay, loi, thuLai])
        cot.axis = .vertical
        cot.spacing = 18
        cot.translatesAutoresizingMaskIntoConstraints = false
        che.addSubview(cot)
        NSLayoutConstraint.activate([
            cot.centerYAnchor.constraint(equalTo: che.centerYAnchor),
            cot.leadingAnchor.constraint(equalTo: che.leadingAnchor, constant: 32),
            cot.trailingAnchor.constraint(equalTo: che.trailingAnchor, constant: -32),
        ])
    }

    @objc private func mo() {
        dangLoi = false
        loi.text = nil
        thuLai.isHidden = true
        che.isHidden = false
        xoay.startAnimating()
        web.load(URLRequest(url: Self.diaChi))
    }

    private func hong(_ lyDo: String) {
        dangLoi = true
        xoay.stopAnimating()
        loi.text = lyDo
        thuLai.isHidden = false
        che.isHidden = false
        #if DEBUG
        TuKiemTra.ghi("KHÔNG MỞ ĐƯỢC: \(lyDo)")
        #endif
    }

    func trove() { if dangLoi { mo() } }

    // MARK: Cầu nối với game

    private func napCauNoi() {
        guard let u = Bundle.main.url(forResource: "cau-noi", withExtension: "js"), var js = try? String(contentsOf: u, encoding: .utf8) else { return }
        if let s = SaoLuu.chung.noiDung, let d = try? JSONEncoder().encode(s), let chu = String(data: d, encoding: .utf8) {
            js = js.replacingOccurrences(of: "null/*SAO_LUU*/", with: chu)
        }
        let c = web.configuration.userContentController
        c.removeAllUserScripts()
        c.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.host == Self.diaChi.host,
              let b = m.body as? [String: Any], let k = b["k"] as? String else { return }
        switch k {
        case "rung": rung((b["p"] as? [NSNumber])?.map { $0.doubleValue } ?? [])
        case "sang": UIApplication.shared.isIdleTimerDisabled = (b["on"] as? Bool) ?? false
        case "luu": if let v = b["v"] as? String { SaoLuu.chung.cat(v) }
        case "xoa": SaoLuu.chung.xoa(); napCauNoi() // xoá nhân vật thật: lần tải lại sau đừng trả bản cũ về
        default: break
        }
    }

    /// Game gửi kiểu navigator.vibrate: một số ms, hoặc [rung, nghỉ, rung]
    private func rung(_ p: [Double]) {
        #if DEBUG
        TuKiemTra.soLanRung += 1
        #endif
        guard let dau = p.first else { return }
        if p.count >= 3 {
            rungManh.impactOccurred()
            DispatchQueue.main.asyncAfter(deadline: .now() + (dau + p[1]) / 1000) { [rungManh] in rungManh.impactOccurred() }
        } else if dau >= 25 { rungVua.impactOccurred() } else { rungNhe.impactOccurred() }
    }

    // MARK: Tải trang

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = a.request.url, a.targetFrame?.isMainFrame ?? true, u.scheme == "https" || u.scheme == "http", u.host != Self.diaChi.host else { return decisionHandler(.allow) }
        UIApplication.shared.open(u) // liên kết ra ngoài thì mở bằng Safari
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if r.isForMainFrame, let h = r.response as? HTTPURLResponse, h.statusCode >= 400 {
            decisionHandler(.cancel)
            hong("Máy chủ của game đang bận (mã \(h.statusCode)).\nĐợi vài phút rồi bấm Thử lại.")
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        che.isHidden = true
        xoay.stopAnimating()
        #if DEBUG
        TuKiemTra.chay(w)
        #endif
    }

    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { xemLoi(e) }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { xemLoi(e) }
    private func xemLoi(_ e: Error) {
        let x = e as NSError
        if dangLoi || (x.domain == NSURLErrorDomain && x.code == NSURLErrorCancelled) { return }
        hong("Chưa mở được game.\nLần mở đầu tiên cần có mạng để tải game về máy (khoảng 38 MB).")
    }

    /// iPhone thiếu bộ nhớ thì tắt trang: tải lại, game tự vào tiếp chỗ đang chơi
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) {
        UIApplication.shared.isIdleTimerDisabled = false
        if w.url == nil { mo() } else { napCauNoi(); w.reload() }
    }
}

/// WKUserContentController giữ chặt đối tượng nghe; bọc lại để không giữ vòng
private final class NguoiNghe: NSObject, WKScriptMessageHandler {
    weak var dich: ManGame?
    init(_ d: ManGame) { dich = d }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { dich?.userContentController(c, didReceive: m) }
}

#if DEBUG
/// Chỉ có trong bản chạy thử trên máy Mac của GitHub, không có trong bản cài lên điện thoại
enum TuKiemTra {
    static var soLanRung = 0
    static var xong = false
    static func ghi(_ s: String) {
        let u = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("kq.txt")
        try? s.write(to: u, atomically: true, encoding: .utf8)
    }
    static func chay(_ w: WKWebView) {
        guard !xong, let js = ProcessInfo.processInfo.environment["GHKA_THU"] else { return }
        xong = true
        w.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
            let kq: String
            switch r { case .success(let v): kq = "\(v)"; case .failure(let e): kq = "LỖI JS: \(e)" }
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { // đợi bản sao lưu ghi xong
                ghi("\(kq)\nmáy: rung \(soLanRung) lần, giữ sáng \(UIApplication.shared.isIdleTimerDisabled), bản sao lưu \(SaoLuu.chung.noiDung?.count ?? 0) ký tự")
            }
        }
    }
}
#endif
