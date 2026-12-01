// Pronalazi bele pravougaone nalepnice u slici (RGBA niz, umanjena slika).
(function(root){
function findLabels(d,w,h){
  const n=w*h,v=new Uint8Array(n),hist=new Uint32Array(256);
  for(let i=0;i<n;i++){const r=d[i*4],g=d[i*4+1],b=d[i*4+2];const mn=Math.min(r,g,b),mx=Math.max(r,g,b);
    const y=(r*77+g*150+b*29)>>8;v[i]=(mx-mn<45)?y:0;hist[y]++}
  let acc=0,p=255;for(;p>0;p--){acc+=hist[p];if(acc>n*0.12)break}
  const T=Math.max(135,Math.min(215,p-12));
  const m=new Uint8Array(n);for(let i=0;i<n;i++)m[i]=v[i]>=T?1:0;
  // zatvaranje: popuni slova unutar nalepnice (dilatacija pa erozija, radijus 2)
  const dil=(a,val)=>{const o=new Uint8Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let f=!val;
    for(let dy=-2;dy<=2&&f!==val;dy++)for(let dx=-2;dx<=2;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;if(!!a[yy*w+xx]===!!val){f=val;break}}
    o[y*w+x]=f?1:0}return o};
  const mc=dil(dil(m,1),0);
  const lab=new Int32Array(n).fill(-1),out=[];const st=[];
  for(let s=0;s<n;s++){if(!mc[s]||lab[s]>=0)continue;
    let area=0,x0=w,y0=h,x1=0,y1=0,sx=0,sy=0,sxx=0,syy=0,sxy=0;st.push(s);lab[s]=s;
    while(st.length){const i=st.pop(),x=i%w,y=(i-x)/w;area++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;
      if(x>0&&mc[i-1]&&lab[i-1]<0){lab[i-1]=s;st.push(i-1)}if(x<w-1&&mc[i+1]&&lab[i+1]<0){lab[i+1]=s;st.push(i+1)}
      if(y>0&&mc[i-w]&&lab[i-w]<0){lab[i-w]=s;st.push(i-w)}if(y<h-1&&mc[i+w]&&lab[i+w]<0){lab[i+w]=s;st.push(i+w)}}
    if(area<n*0.01)continue;
    const cx=sx/area,cy=sy/area,mu20=sxx/area-cx*cx,mu02=syy/area-cy*cy,mu11=sxy/area-cx*cy;
    const ang=0.5*Math.atan2(2*mu11,mu20-mu02); // glavna osa
    const l1=(mu20+mu02)/2+Math.sqrt(((mu20-mu02)/2)**2+mu11*mu11),l2=(mu20+mu02)/2-Math.sqrt(((mu20-mu02)/2)**2+mu11*mu11);
    const L=Math.sqrt(12*l1),S=Math.sqrt(12*Math.max(l2,0)); // stranice ekvivalentnog pravougaonika
    const fill=area/(L*S||1),aspect=L/(S||1);
    if(fill<0.6||aspect>6||S<h*0.04)continue;
    // tamni pikseli (slova) unutar bbox-a
    let dark=0,tot=0;for(let y=y0;y<=y1;y+=2)for(let x=x0;x<=x1;x+=2){if(lab[y*w+x]!==s)continue;tot++;if(!m[y*w+x])dark++}
    const dr=dark/(tot||1);if(dr<0.02||dr>0.45)continue;
    const touches=(x0===0)+(y0===0)+(x1===w-1)+(y1===h-1);
    out.push({cx,cy,L,S,ang:ang*180/Math.PI,area,fill,dr,score:area*Math.min(1,fill)*(touches>1?0.3:1)*(dr>0.04?1:0.5)});
  }
  return out.sort((a,b)=>b.score-a.score).slice(0,3);
}
root.findLabels=findLabels;
if(typeof module!=='undefined')module.exports={findLabels};
})(typeof window!=='undefined'?window:globalThis);
