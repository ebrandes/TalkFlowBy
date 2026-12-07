// micwatch: diz quais apps estão usando o microfone agora (macOS 14+) e, com a permissão de
// Gravação de Tela, os títulos das janelas dos apps de reunião (para separar chamadas seguidas).
// Imprime uma linha JSON sempre que algo muda, por exemplo:
// {"apps":[{"bundleId":"com.microsoft.teams2","pid":123}],"windows":[{"bundleId":"com.microsoft.teams2","title":"Daily | Microsoft Teams"}]}
// Não grava nem lê áudio nem a tela; só consulta o estado dos processos e os títulos das janelas.

import AppKit
import CoreAudio
import CoreGraphics
import Foundation

func readProperty<T: BinaryInteger>(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector, _ initial: T) -> T? {
    var address = AudioObjectPropertyAddress(
        mSelector: selector,
        mScope: kAudioObjectPropertyScopeGlobal,
        mElement: kAudioObjectPropertyElementMain)
    var value = initial
    var size = UInt32(MemoryLayout<T>.size)
    let status = AudioObjectGetPropertyData(object, &address, 0, nil, &size, &value)
    return status == noErr ? value : nil
}

func processObjects() -> [AudioObjectID] {
    var address = AudioObjectPropertyAddress(
        mSelector: kAudioHardwarePropertyProcessObjectList,
        mScope: kAudioObjectPropertyScopeGlobal,
        mElement: kAudioObjectPropertyElementMain)
    var size: UInt32 = 0
    let system = AudioObjectID(kAudioObjectSystemObject)
    guard AudioObjectGetPropertyDataSize(system, &address, 0, nil, &size) == noErr, size > 0 else { return [] }
    var ids = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size)
    guard AudioObjectGetPropertyData(system, &address, 0, nil, &size, &ids) == noErr else { return [] }
    return ids
}

func bundleId(_ process: AudioObjectID) -> String? {
    var address = AudioObjectPropertyAddress(
        mSelector: kAudioProcessPropertyBundleID,
        mScope: kAudioObjectPropertyScopeGlobal,
        mElement: kAudioObjectPropertyElementMain)
    var value: Unmanaged<CFString>? = nil
    var size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
    guard AudioObjectGetPropertyData(process, &address, 0, nil, &size, &value) == noErr,
          let cf = value?.takeRetainedValue() else { return nil }
    let s = cf as String
    return s.isEmpty ? nil : s
}

struct App: Codable, Hashable { let bundleId: String; let pid: Int32 }
struct Win: Codable, Hashable { let bundleId: String; let title: String }
struct Report: Codable, Equatable { let apps: [App]; let windows: [Win]? }

/** Só as janelas dos apps de reunião: o resto da tela não interessa e não sai daqui. */
let watched = ["com.microsoft.teams", "com.google.chrome", "com.microsoft.edgemac", "org.mozilla.firefox",
               "com.brave.browser", "company.thebrowser.browser", "com.apple.safari", "us.zoom.xos"]
var bundles = [pid_t: String]()

/** Títulos das janelas dos apps de reunião; nil sem a permissão de Gravação de Tela (o macOS esconde os títulos). */
func windowTitles() -> [Win]? {
    guard CGPreflightScreenCaptureAccess() else { return nil }
    guard let list = CGWindowListCopyWindowInfo([.optionAll, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else { return nil }
    var out = Set<Win>()
    for w in list {
        guard let pid = w[kCGWindowOwnerPID as String] as? pid_t,
              let title = w[kCGWindowName as String] as? String, !title.isEmpty,
              (w[kCGWindowLayer as String] as? Int ?? 0) == 0 else { continue }
        let bid: String
        if let known = bundles[pid] {
            bid = known
        } else {
            bid = NSRunningApplication(processIdentifier: pid)?.bundleIdentifier ?? ""
            bundles[pid] = bid
        }
        let lower = bid.lowercased()
        guard watched.contains(where: { lower.hasPrefix($0) }) else { continue }
        out.insert(Win(bundleId: bid, title: title))
    }
    return out.sorted { ($0.bundleId, $0.title) < ($1.bundleId, $1.title) }
}

func snapshot() -> [App] {
    var result = Set<App>()
    for process in processObjects() {
        let running: UInt32 = readProperty(process, kAudioProcessPropertyIsRunningInput, UInt32(0)) ?? 0
        guard running != 0, let id = bundleId(process) else { continue }
        let pid: pid_t = readProperty(process, kAudioProcessPropertyPID, pid_t(0)) ?? 0
        result.insert(App(bundleId: id, pid: pid))
    }
    return result.sorted { $0.bundleId < $1.bundleId }
}

let interval = CommandLine.arguments.count > 1 ? Double(CommandLine.arguments[1]) ?? 2 : 2
let encoder = JSONEncoder()
var last: Report? = nil
setvbuf(stdout, nil, _IOLBF, 0)

while true {
    let now = Report(apps: snapshot(), windows: windowTitles())
    if now != last, let data = try? encoder.encode(now), let line = String(data: data, encoding: .utf8) {
        print(line)
        last = now
    }
    // Processos que fecharam não precisam ficar na memória.
    if bundles.count > 500 { bundles.removeAll() }
    Thread.sleep(forTimeInterval: interval)
}
