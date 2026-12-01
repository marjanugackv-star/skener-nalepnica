// Izdvaja šifru i opis iz OCR teksta magacinske nalepnice.
(function(root){
function fixCode(s){
  s=s.toUpperCase().replace(/[^A-Z0-9]/g,'');
  // niz slova O uz cifru su nule (npr. KATEROO015006)
  let prev;do{prev=s;s=s.replace(/O(?=[0-9])/g,'0').replace(/(?<=[0-9])O/g,'0').replace(/[DQ](?=[0-9DQ]*[0-9])(?<=[0-9][DQ]*[DQ])/g,'0')}while(s!==prev);
  const first=s.search(/[0-9]/);
  let out='';
  for(let i=0;i<s.length;i++){
    let c=s[i];const prev=s[i-1]||'',next=s[i+1]||'';
    const nearDigit=/[0-9]/.test(prev)||/[0-9]/.test(next);
    if(c==='O'&&(nearDigit||(first>=0&&i>first)))c='0';
    if((c==='I'||c==='L')&&/[0-9]/.test(prev)&&/[0-9]/.test(next))c='1';
    out+=c;
  }
  return out;
}
function codeInLine(l){
  let best='',bs=0;
  const m=String(l).toUpperCase().match(/[A-Z0-9][A-Z0-9 ]{7,}[A-Z0-9]/g)||[];
  for(const t of m){const pc=t.split(' ');
    for(let a=0;a<pc.length;a++)for(let b=a;b<pc.length;b++){
      const c=pc.slice(a,b+1).join('');if(c.length<8||c.length>24)continue;
      const d=(c.match(/[0-9]/g)||[]).length,L=(c.match(/[A-Z]/g)||[]).length;if(d<3||L<2)continue;
      const sc=c.length+d*0.5-(b-a)*2+(c.length===16?6:0);if(sc>bs){bs=sc;best=c}}}
  return {code:best,score:bs};
}
// OCR-svesna udaljenost: zamene slicnih znakova (O/0, I/1, S/5...) kostaju manje
const SIM={'O0':.2,'0O':.2,'D0':.4,'0D':.4,'QO':.4,'OQ':.4,'I1':.2,'1I':.2,'L1':.4,'1L':.4,'T1':.5,'1T':.5,'S5':.3,'5S':.3,'B8':.3,'8B':.3,'Z2':.3,'2Z':.3,'G6':.4,'6G':.4,'A4':.5,'4A':.5,'E3':.6,'3E':.6,'7T':.5,'T7':.5,'1A':.6,'A1':.6,'CG':.5,'GC':.5,'UV':.5,'VU':.5,'HN':.6,'NH':.6,'MN':.6,'NM':.6};
function dist(a,b){
  const m=a.length,n=b.length;let prev=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){const cur=[i];for(let j=1;j<=n;j++){
    const x=a[i-1],y=b[j-1];const sub=x===y?0:(SIM[x+y]??1);
    cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+sub)}prev=cur}
  return prev[n];
}
function matchKnown(code,list){
  if(!code||!list||!list.length)return null;
  let best=null,bd=1e9,second=1e9;
  for(const k of list){if(Math.abs(k.sifra.length-code.length)>3)continue;const d=dist(code,k.sifra);
    if(d<bd){second=bd;bd=d;best=k}else if(d<second)second=d}
  if(!best)return null;
  const lim=Math.max(1.5,code.length*0.22);
  if(bd>lim)return null;
  // dve skoro iste sifre: ne pogadjaj, trazi proveru
  return {...best,dist:bd,ambiguous:bd>0&&second-bd<0.6};
}
function parseLabel(text){
  const lines=String(text||'').split(/\n/).map(l=>l.replace(/[|\\_“”"‘’`~]+/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
  let best=-1,bestScore=0,code='';
  lines.forEach((l,i)=>{
    // kandidat: najduži niz velikih slova/cifara (razmaci unutar dozvoljeni)
    const m=l.match(/[A-Z0-9][A-Z0-9 ]{7,}[A-Z0-9]/g)||[];
    for(const t of m){
      const pc=t.split(' ');
      for(let a=0;a<pc.length;a++)for(let b=a;b<pc.length;b++){
        const c=pc.slice(a,b+1).join('');
        if(c.length<8||c.length>24)continue;
        const d=(c.match(/[0-9]/g)||[]).length,L=(c.match(/[A-Z]/g)||[]).length;
        if(d<3||L<2)continue;
        const score=c.length+d*0.5-(b-a)*2+(c.length===16?6:0);
        if(score>bestScore){bestScore=score;best=i;code=c}
      }
    }
  });
  if(best<0)return {sifra:'',opis:'',ok:false,q:0};
  const desc=[];
  for(let i=best+1;i<lines.length&&desc.length<5;i++){
    const l=lines[i];
    const an=(l.match(/[A-Za-z0-9čćšžđČĆŠŽĐ]/g)||[]).length;
    const letters=(l.match(/[A-Za-zčćšžđČĆŠŽĐ]/g)||[]).length;
    if(an<2||an/l.replace(/ /g,'').length<0.6||(desc.length===0&&letters<3)){if(desc.length)break;else continue}
    if(/^[^A-Za-z0-9]*[A-Z0-9]{8,}[^A-Za-z]*$/.test(l)&&l.replace(/\W/g,'').length>=8&&desc.length===0)continue;
    desc.push(l.replace(/^[^A-Za-z0-9(]+/,'').replace(/[^A-Za-z0-9).,%/]+$/,'').replace(/,\s+[A-Za-z=]$/,',').replace(/\s+[^A-Za-z0-9\s]$/,'').trim());
  }
  const opis=desc.join(' ').replace(/\s+,/g,',').trim();
  const tk=opis.split(/\s+/).filter(Boolean);
  const q=tk.length?tk.filter(w=>/[A-Za-z]{3,}|^[0-9][0-9.,:/x-]*[a-z]*,?$/.test(w)).length/tk.length:0;
  return {sifra:fixCode(code),opis,ok:true,q};
}
root.parseLabel=parseLabel;root.fixCode=fixCode;root.codeInLine=codeInLine;root.matchKnown=matchKnown;
if(typeof module!=='undefined')module.exports={parseLabel,fixCode,codeInLine,matchKnown};
})(typeof window!=='undefined'?window:globalThis);
