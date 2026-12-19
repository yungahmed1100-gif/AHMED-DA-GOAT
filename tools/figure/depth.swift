import CoreML
import CoreImage
import AppKit
let a = CommandLine.arguments
let compiled = try MLModel.compileModel(at: URL(fileURLWithPath: a[1]))
let m = try MLModel(contentsOf: compiled)
if a.count < 4 { print(m.modelDescription); exit(0) }
let inName = m.modelDescription.inputDescriptionsByName.keys.first!, outName = m.modelDescription.outputDescriptionsByName.keys.first!
let c = m.modelDescription.inputDescriptionsByName[inName]!.imageConstraint!
let ctx = CIContext()
for k in stride(from: 2, to: a.count, by: 2) {
  let img = CIImage(contentsOf: URL(fileURLWithPath: a[k]))!
  var pb: CVPixelBuffer?
  CVPixelBufferCreate(nil, c.pixelsWide, c.pixelsHigh, kCVPixelFormatType_32ARGB, nil, &pb)
  let s = img.transformed(by: CGAffineTransform(scaleX: CGFloat(c.pixelsWide)/img.extent.width, y: CGFloat(c.pixelsHigh)/img.extent.height))
  ctx.render(s, to: pb!)
  let out = try m.prediction(from: MLDictionaryFeatureProvider(dictionary: [inName: MLFeatureValue(pixelBuffer: pb!)]))
  let d = out.featureValue(for: outName)!.imageBufferValue!
  CVPixelBufferLockBaseAddress(d, .readOnly)
  let w = CVPixelBufferGetWidth(d), h = CVPixelBufferGetHeight(d), bpr = CVPixelBufferGetBytesPerRow(d), base = CVPixelBufferGetBaseAddress(d)!
  var f = [Float](repeating: 0, count: w*h)
  for y in 0..<h { let row = base.advanced(by: y*bpr).assumingMemoryBound(to: Float16.self); for x in 0..<w { f[y*w+x] = Float(row[x]) } }
  try f.withUnsafeBytes { Data($0) }.write(to: URL(fileURLWithPath: a[k+1]))
  print(a[k], w, h, f.min()!, f.max()!, String(format: "%08x", CVPixelBufferGetPixelFormatType(d)))
}
