// uso: node cap.js html base_pad.mp4 saida.mp4 [tempos de teste...]
const {chromium}=require('playwright');const {spawn,execFileSync}=require('child_process');
const [html,base,out,...testes]=process.argv.slice(2);const FPS=+process.env.FPS,DUR=+process.env.DUR;
(async()=>{
 const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
 await pg.goto('file://'+html+'?d='+process.env.DADOS);await pg.evaluate(()=>window.pronto);
 if(testes.length){for(const t of testes){await pg.evaluate(t=>render(t),+t);
   await pg.screenshot({path:out+'_'+t+'.png',omitBackground:true});
   execFileSync('ffmpeg',['-loglevel','error','-y','-ss',t,'-i',base,'-i',out+'_'+t+'.png','-filter_complex','[0][1]overlay,scale=540:960','-frames:v','1',out+'_'+t+'.jpg']);}
   await b.close();return;}
 const ff=spawn('ffmpeg',['-loglevel','error','-y','-i',base,'-f','image2pipe','-framerate',''+FPS,'-c:v','png','-i','-',
  '-filter_complex','[0:v][1:v]overlay=0:0:eof_action=pass[v]','-map','[v]','-an','-c:v','libx264','-preset','slow','-crf','14','-profile:v','high','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-r',''+FPS,'-t',''+DUR,out],{stdio:['pipe','inherit','inherit']});
 const N=Math.round(DUR*FPS);
 for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),i/FPS);const png=await pg.screenshot({omitBackground:true});
  if(!ff.stdin.write(png))await new Promise(r=>ff.stdin.once('drain',r)); if(i%300==0)console.log('quadro',i,'/',N);}
 ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();
})();
