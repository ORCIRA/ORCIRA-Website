import Foundation
import CoreGraphics
import CoreText

// All geometry is in a 1920 x 1080 space, with y increasing down the page.
func rgb(_ value:Int)->CGColor {
    CGColor(red:Double(value>>16)/255,green:Double((value>>8)&255)/255,blue:Double(value&255)/255,alpha:1)
}
let white=rgb(0xf4f8f6), lime=rgb(0xc5fa78), muted=rgb(0xb2c4c0), blue=rgb(0x89def6), gold=rgb(0xffcd80)
let ink=rgb(0x080d0c), paper=rgb(0x0f1c1a), line=rgb(0x354941)
func clamp(_ x:Double)->Double{ max(0,min(1,x)) }
func ease(_ x:Double)->Double { let v=clamp(x); return v*v*(3-2*v) }
func out(_ x:Double)->Double { 1-pow(1-clamp(x),4) }
func blend(_ a:Double,_ b:Double,_ f:Double)->Double { a+(b-a)*f }
let tau=Double.pi*2
let width=1920,height=1080
let space=CGColorSpaceCreateDeviceRGB()
let info=CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue
let g=CGContext(data:nil,width:width,height:height,bitsPerComponent:8,bytesPerRow:4*width,space:space,bitmapInfo:info)!
var t=0.0
var fonts:[String:CTFont]=[:]
var overflow=Set<String>()
func state(_ alpha:Double=1,_ x:Double=0,_ y:Double=0,_ body:()->Void) {
    if alpha<=0 {return}
    g.saveGState();g.translateBy(x:x,y:-y)
    if alpha<1 {g.setAlpha(alpha);g.beginTransparencyLayer(auxiliaryInfo:nil)}
    body()
    if alpha<1 {g.endTransparencyLayer()}
    g.restoreGState()
}
func appear(_ a:Double,_ b:Double,_ body:()->Void){
    let enter=out((t-a)/0.55),exit=ease((t-b+0.36)/0.36)
    state(enter*(1-exit),0,(1-enter)*34-exit*18,body)
}
func text(_ txt:String,_ x:Double,_ y:Double,_ size:Double,_ color:CGColor=white,_ style:String="medium",_ anchor:String="left",_ maxWidth:Double=1900) {
    let face=["bold":"HelveticaNeue-Bold","regular":"HelveticaNeue","mono":"Menlo","medium":"HelveticaNeue-Medium"][style]!
    let key=face+String(size)
    if fonts[key]==nil {fonts[key]=CTFontCreateWithName(face as CFString,size,nil)}
    let attr=[kCTFontAttributeName:fonts[key]!,kCTForegroundColorAttributeName:color,kCTKernAttributeName:(size*(style=="mono" ? 0.055 : -0.031)) as CFNumber] as CFDictionary
    let l=CTLineCreateWithAttributedString(CFAttributedStringCreate(nil,txt as CFString,attr))
    let w=CTLineGetTypographicBounds(l,nil,nil,nil)
    let left=x-(anchor=="center" ? w/2 : (anchor=="right" ? w : 0))
    if w>maxWidth || left<0 || left+w>1920 { overflow.insert("\(txt) \(Int(w)) / \(Int(maxWidth))") }
    g.textPosition=CGPoint(x:left,y:1080-y)
    CTLineDraw(l,g)
}
func point(_ x:Double,_ y:Double)->CGPoint{CGPoint(x:x,y:1080-y)}
func segment(_ x:Double,_ y:Double,_ a:Double,_ b:Double,_ color:CGColor=line,_ weight:Double=2){
    g.setStrokeColor(color);g.setLineWidth(weight);g.move(to:point(x,y));g.addLine(to:point(a,b));g.strokePath()
}
func card(_ x:Double,_ y:Double,_ w:Double,_ h:Double,_ col:CGColor=paper,_ stroke:CGColor=line,_ radius:Double=24) {
    let r=CGRect(x:x,y:1080-y-h,width:w,height:h)
    g.setLineWidth(2);g.setFillColor(col);g.setStrokeColor(stroke)
    g.addPath(CGPath(roundedRect:r,cornerWidth:radius,cornerHeight:radius,transform:nil));g.drawPath(using:.fillStroke)
}
func dot(_ x:Double,_ y:Double,_ r:Double,_ col:CGColor){
    g.setFillColor(col);g.fillEllipse(in:CGRect(x:x-r,y:1080-y-r,width:r*2,height:r*2))
}
func pulse(_ x:Double,_ y:Double,_ col:CGColor){
    let p=(t/1.9).truncatingRemainder(dividingBy:1)
    dot(x,y,12+18*p,col.copy(alpha:0.3*(1-p))!);dot(x,y,9,col)
}
func logo(_ x:Double,_ y:Double,_ scale:Double){
    g.setStrokeColor(lime);g.setLineJoin(.round);g.setLineWidth(scale*0.066)
    for i in -1...1 {
        let v=y+Double(i)*scale*0.45
        g.addLines(between:[point(x-scale,v),point(x,v-scale*0.45),point(x+scale,v),point(x,v+scale*0.45)])
        g.closePath();g.strokePath()
    }
}
func title(_ s:String,_ a:Double,_ b:Double) {
    appear(a,b){text(s,960,278,80,white,"bold","center",1770)}
}
func caption(_ s:String,_ a:Double,_ b:Double,_ col:CGColor=white){
    appear(a,b){text(s,960,926,53,col,"medium","center",1720)}
}
func backdrop(){
    g.setFillColor(ink);g.fill(CGRect(x:0,y:0,width:1920,height:1080))
    let wash=CGGradient(colorsSpace:space, colors:[rgb(0x173027),ink] as CFArray,locations:[0,1])!
    g.drawRadialGradient(wash,startCenter:point(1010+sin(t*0.4)*200,610),startRadius:12,endCenter:point(960,610),endRadius:890,options:[])
    g.setStrokeColor(lime.copy(alpha:0.085)!);g.setLineWidth(1.2)
    for j in 0..<26 {
        for k in 0...90 {
            let u=Double(k)/90
            let y=600+155*sin(u*6.2+Double(j)*0.045+t*0.19)+Double(j-13)*12+32*cos(u*12+t*0.34)
            if k==0 {g.move(to:point(0,y))} else {g.addLine(to:point(1920*u,y))}
        }
        g.strokePath()
    }
    logo(126,93,35)
    text("ORCIRA",188,112,52,white,"bold")
    text("or-SEER-uh",420,107,35,lime,"medium")
    text("O-R-C-I-R-A",640,107,32,muted,"mono")
    text("PROPOSED CYBER INVESTIGATION STANDARD",1820,107,31,muted,"mono","right")

    segment(90,156,1830,156);segment(90,156,90+1740*t/50,156,lime,4)
}
func teams(){
    if t>12.5{return}
    let join=ease((t-5.4)/0.97)
    title("Two teams investigate a cloud change.",-0.23,5.7)
    caption("Why write the same procedure twice?",2.65,5.68,lime)
    title("Both teams reuse one ORCIRA question.",5.93,12.36)
    for k in 0...1 {
        if k==1 && join==1 {continue}
        let x=blend(k==0 ? 100:1010,262,join),w=blend(810,1396,join)
        let a=out((t-0.34-0.32*Double(k))/0.75)
        state(a*(k==1 ? (1-join):1),x,368+60*(1-a)){
            card(12,24,w-24,402,rgb(0x0c1614))
            card(6,12,w-12,402,rgb(0x11201a))
            card(0,0,w,402,paper,join>0.94 ? lime:line)
            state(1-ease(join*2)){
                text(k==0 ? "TEAM A":"TEAM B",56,83,38,k==0 ? blue:lime,"mono")
                segment(56,126,w-56,126)
                text("Was the change",56,226,70)
                text("recorded?",56,311,70)
            }
            state(ease((join-0.58)*2.38)){
                text("Q4    SHARED INVESTIGATION STEP",64,81,36,lime,"mono")
                text("v0.20261016a",w-64,81,36,muted,"mono","right")
                segment(64,126,w-64,126)
                text("Was the change recorded?",64,236,80,white,"bold")
                appear(7.23,12.36){text("Match the tenant, resource, action and time.",64,333,56,muted)}
            }
        }
    }
    caption("The question tells both teams what evidence to look for.",8.43,12.36,lime)
}
struct Step {
    let start,end:Double
    let label,headline,question,who,fact,source,outcome,caption:String
    let color:CGColor
}
let steps=[
 Step(start:12.5,end:20,label:"Q4    SHARED STEP",headline:"An agent checks the audit log.",question:"Was the change recorded?",who:"AGENT",fact:"The log shows a bucket change at 08:42 UTC.",source:"Audit event change-17",outcome:"Yes",caption:"The record links the agent’s answer to the event.",color:lime),
 Step(start:20,end:28,label:"Q9001    VENDOR STEP",headline:"The vendor adds an export check.",question:"Does the export identify gaps?",who:"AGENT",fact:"The receipt flags a gap after 08:50 UTC.",source:"Export receipt 17",outcome:"Yes",caption:"The gap comes after the recorded change.",color:blue),
 Step(start:28,end:36.5,label:"Q9002    BUSINESS STEP",headline:"Your team adds its review policy.",question:"Does this change need review?",who:"ANALYST",fact:"The production register is unavailable.",source:"Review policy v1.0",outcome:"Unknown",caption:"The rule applies only to production resources.",color:gold)
]
func caseWalk(){
    if t<12.3 || t>37.5{return}
    let idx=t<20 ? 0 : (t<28 ? 1:2)
    let s=steps[idx],k=t-s.start
    let appearAt=s.start+1.86
    title(s.headline,s.start,s.end)
    let a=out((t-12.35)/0.6)*(1-ease((t-36.22)/0.56))
    state(a,0,(1-a)*30){
        card(136,358,1648,446)
        let turn=out(k/0.58)*(1-ease((t-s.end+0.34)/0.34))
        state(turn,(1-turn)*55,0){
            text(s.label,207,441,38,s.color,"mono")
            text("EXAMPLE CASE",1708,441,34,muted,"mono","right")
            text(s.question,206,548,76,white,"bold")
            segment(208,600,1712,600)
            appear(appearAt,s.end){
                pulse(223,672,s.color)
                text(s.who,260,687,36,s.color,"mono")
                text(s.source,562,688,45,white)
                text(s.fact,207,760,47,muted)
            }
            let progress=ease((t-appearAt-0.45)/0.66)
            segment(1100,675,1100+191*progress,675,s.color,3)
            if progress>0 {dot(1100+191*progress,675,6,s.color)}
            appear(appearAt+1,s.end){
                text(s.outcome,1708,715,79,s.color,"bold","right",412)
            }
        }
    }
    if idx==2 {
        caption(s.caption,s.start+0.6,32.8)
        caption("The log alone can’t tell us if that rule applies.",32.93,36.52,gold)
    } else {
        caption(s.caption,appearAt+1.54,s.end,s.color)
    }
}
func handoff(){
    if t<36.42{return}
    let slide=ease((t-43.73)/0.92)
    title("The analyst exports one case record.",36.62,43.91)
    title("The next reviewer knows where to start.",44.15,50.4)
    let open=out((t-36.47)/0.86)
    state(open,0,50*(1-open)+44*slide){
        card(95,348,1730,455,paper,line)
        text("CLOUD EXAMPLE   /   v1.4.0",152,418,35,lime,"mono")
        text("QUESTION VERSIONS INCLUDED",1763,418,33,muted,"mono","right")
        segment(150,464,1766,464)
        for (i,s) in steps.enumerated(){
            let y=535.0+Double(i)*108
            let row=out((t-36.9-Double(i)*0.58)/0.52)
            state(row*(i==2 ? 1:1-slide*0.74),0,(1-row)*22){
                let desc=["Change recorded","Gaps documented","Review required"][i]
                let identifier=["Q4","Q9001","Q9002"][i]
                text(identifier,150,y,37,s.color,"mono")
                text(desc,342,y,47)
                text(i==2 ? "Analyst":"Agent",824,y,44,muted)
                text(["Event change-17","Receipt 17","Policy v1.0"][i],1082,y,44,muted)
                text(s.outcome,1760,y,51,s.color,"bold","right")
                if i<2 {segment(150,y+34,1766,y+34)}
            }
        }
    }
    caption("An auditor can trace each answer to its source and author.",39.12,43.9,lime)
    if slide>0 {
        state(slide,0,25*(1-slide)){
            card(98,393,1724,321,paper,paper)
            text("NEXT QUESTION",164,490,37,gold,"mono")
            text("Is this storage bucket in production?",164,605,74,white,"bold")
            segment(161,698,1750,698,line)
            pulse(163,697,gold)
        }
    }
    caption("Reuse the procedure. Keep the audit trail.",45.7,50.4,lime)
}
let args=CommandLine.arguments
let start=Double(args[1])!,count=Int(args[2])!
for i in 0..<count {
    autoreleasepool {
        t=start+Double(i)/30
        backdrop()
        state(1-ease((t-12.12)/0.37),0,-45*ease((t-12.12)/0.37)){teams()}
        caseWalk()
        handoff()
        g.flush()
        _=fwrite(g.data!,1,4*width*height,stdout)
    }
}
if !overflow.isEmpty {FileHandle.standardError.write(Data((overflow.joined(separator:"\n")+"\n").utf8))}
