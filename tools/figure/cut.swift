import Vision
import CoreImage
import AppKit
let a = CommandLine.arguments
let url = URL(fileURLWithPath: a[1])
let ci = CIImage(contentsOf: url, options: [.applyOrientationProperty: true])!
let h = VNImageRequestHandler(ciImage: ci)
let r = VNGenerateForegroundInstanceMaskRequest()
let p = VNGeneratePersonSegmentationRequest(); p.qualityLevel = .accurate; p.outputPixelFormat = kCVPixelFormatType_OneComponent8
let f = VNDetectFaceLandmarksRequest()
try h.perform([r, p, f])
let ctx = CIContext()
func save(_ i: CIImage, _ path: String) { try! ctx.writePNGRepresentation(of: i, to: URL(fileURLWithPath: path), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!) }
if let o = r.results?.first {
  print("instances", o.allInstances.count)
  for i in o.allInstances { save(CIImage(cvPixelBuffer: try o.generateMaskedImage(ofInstances: [i], from: h, croppedToInstancesExtent: false)), "\(a[2])/inst\(i).png") }
}
if let o = p.results?.first { save(CIImage(cvPixelBuffer: o.pixelBuffer), "\(a[2])/person.png") }
for x in f.results ?? [] { print("face", x.boundingBox, "yaw", x.yaw ?? 0, "roll", x.roll ?? 0, "pitch", x.pitch ?? 0) }
