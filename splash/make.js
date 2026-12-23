// Draws the iPhone/iPad launch pictures from source.html, one for each size named in index.html. node splash/make.js
// (then raise ?v= in index.html). Uses ImageMagick to keep the files small.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
(async()=>{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),src=fs.readFileSync(path.join(__dirname,'source.html'),'utf8'),b=await chromium.launch();
for(const [,w,h,d,f] of html.matchAll(/startup-image" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\)[^>]*href="splash\/([^?"]+)/g)){
  const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:+d}),out=path.join(__dirname,f);await p.setContent(src);await p.screenshot({path:out});await p.close();
  execFileSync('convert',[out,'-dither','FloydSteinberg','-colors','256','-strip','PNG8:'+out]);console.log(f,w*d+'x'+h*d,Math.round(fs.statSync(out).size/1024)+' KB');}
await b.close();})();
