import UIKit

/// Bản lưu thứ hai của nhân vật, nằm trong ứng dụng (ngoài bộ nhớ của trang web).
final class SaoLuu {
    static let chung = SaoLuu()
    private(set) var noiDung: String?
    private var canGhi = false
    private var hen: Timer?
    private let tep: URL = {
        let thuMuc = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: thuMuc, withIntermediateDirectories: true)
        return thuMuc.appendingPathComponent("nhan-vat.json")
    }()

    private init() { noiDung = try? String(contentsOf: tep, encoding: .utf8) }

    /// Game lưu rất dày, nên gom lại 2 giây mới ghi ra máy một lần
    func cat(_ s: String) {
        noiDung = s
        canGhi = true
        if hen == nil {
            hen = Timer.scheduledTimer(withTimeInterval: 2, repeats: false) { [weak self] _ in self?.ghiNgay() }
        }
    }

    func xoa() {
        noiDung = nil
        canGhi = false
        hen?.invalidate(); hen = nil
        try? FileManager.default.removeItem(at: tep)
    }

    func ghiNgay() {
        hen?.invalidate(); hen = nil
        guard canGhi, let s = noiDung else { return }
        do { try s.write(to: tep, atomically: true, encoding: .utf8); canGhi = false } catch { /* lần lưu sau ghi lại */ }
    }
}
