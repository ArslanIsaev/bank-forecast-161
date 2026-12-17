"use strict";
// Исходные ряды. Источники и точность приведены в sources.js и отчёте.
const series = [
 {name:"Активы",unit:"млрд ₽", y:[4929,6737,7105,8629,10836,15097,18210,25200,27335,25369,27112,31197,29958,36016,41165,41872,52307,60855,68815]},
 {name:"Чистая прибыль",unit:"млрд ₽",y:[106.5,97.7,24.4,181.6,315.9,347.9,362,290.3,222.9,541.9,748.7,831.7,845,760.3,1245.9,270.5,1508.6,1580.3,1705.9]},
 {name:"Инфляция",unit:"%",y:[110.2,112.3,109.8,109.1,106.4,107.3,106.2,111.7,114.2,106.2,103.8,104.3,103.4,103.8,107.1,111.7,107.6,110.1,103.7].map(i=>+(i-100).toFixed(1))}
];
const names=["Наивная","Тренд","AR(1)","kNN-4"];
const sum=x=>x.reduce((s,v)=>s+v,0), mean=x=>sum(x)/x.length;
function ols(x,y){
 const n=x.length,sx=sum(x),sy=sum(y),xx=sum(x.map(v=>v*v)),xy=sum(x.map((v,i)=>v*y[i]));
 const b=(n*xy-sx*sy)/(n*xx-sx*sx), a=(sy-b*sx)/n;
 const residual=y.map((v,i)=>v-a-b*x[i]);
 return {n,sx,sy,xx,xy,a,b,residual,r2:1-sum(residual.map(v=>v*v))/sum(y.map(v=>(v-mean(y))**2))};
}
function neighbors(y,v,k=4,omit=-1){
 // Ключ для равных расстояний — сначала более позднее наблюдение.
 return y.slice(0,-1).map((x,i)=>({year:2007+i,x,next:y[i+1],d:+Math.abs(v-x).toFixed(8)}))
 .filter(t=>t.year!==2007+omit).sort((a,b)=>a.d-b.d||b.year-a.year).slice(0,k);
}
function fit(y,k=4){
 const n=y.length,origin=2006+n, trend=ols(y.map((_,i)=>i+1),y),ar=ols(y.slice(0,-1),y.slice(1));
 let last=y[n-1],r=last,v=last; const rows=[];
 for(let h=1;h<=5;h++){
   const near=neighbors(y,v,k);
   const input=v,lag=r;
   v=mean(near.map(t=>t.next)); r=ar.a+ar.b*r;
   rows.push({origin,h,year:origin+h,input,lag,near,pred:[last,trend.a+trend.b*(n+h),r,v]});
 }
 return {origin,trend,ar,rows};
}
function score(rows){
 return names.map((name,j)=>{
  const e=rows.map(t=>t.pred[j]-t.fact);
  return {name,mae:mean(e.map(Math.abs)),rmse:Math.sqrt(mean(e.map(v=>v*v))),bias:mean(e)};
 });
}
function evaluate(item,k=4){
 const {y}=item,runs=[],long=[],short=[];
 for(let n=10;n<y.length;n++){
  const run=fit(y.slice(0,n),k);
  run.rows=run.rows.filter(t=>n<=14||t.h===1);
  for(const t of run.rows){
   t.fact=y[n+t.h-1];
   if(t.h===1)short.push(t);
   if(t.h>=3)long.push(t);
  }
  runs.push(run);
 }
 const metrics=score(long), best=metrics.map(t=>t.mae).indexOf(Math.min(...metrics.map(t=>t.mae)));
 return {...item,runs,short,long,metrics,best,one:score(short),full:fit(y,k)};
}
// Совместный бутстрэп остатков за одни и те же годы, 2008–2025.
// Для двух трендов убираем среднее на общем окне. Для kNN исключаем оцениваемую пару и делаем прогноз рекурсивно.
function simulate(results,scale=1,seed=161,N=10000){
 let state=seed;
 const residual=results.map(s=>{
   const a=s.best===3?s.y.slice(1).map((v,i)=>v-mean(neighbors(s.y,s.y[i],4,i).map(t=>t.next))):(s.best===1?s.full.trend:s.full.ar).residual.slice(-18);
   const m=mean(a);return a.map(v=>v-m);
 });
 const years=Array.from({length:5},()=>results.map(()=>[])),example=[];
 for(let i=0;i<N;i++){
  const prev=results.map(s=>s.y.at(-1));
  for(let h=0;h<5;h++){
   state=state*16807%2147483647;
   const index=Math.floor(18*state/2147483647);
   const values=results.map((s,j)=>{
     if(![1,2,3].includes(s.best))throw Error("Для нового победителя требуется определить остатки");
     const base=s.best===3?mean(neighbors(s.y,prev[j]).map(t=>t.next)):s.best===1?s.full.rows[h].pred[1]:s.full.ar.a+s.full.ar.b*prev[j];
     prev[j]=base+scale*residual[j][index];
     years[h][j].push(prev[j]);
     return {base,shock:scale*residual[j][index],value:prev[j]};
   });
   if(i===0)example.push({year:2026+h,state,draw:2008+index,values});
  }
 }
 const intervals=years.map(row=>row.map(a=>{
   a.sort((x,y)=>x-y);
   return [.1,.5,.9].map(p=>a[Math.ceil(p*N)-1]);
 }));
 return {residual,example,intervals};
}
const results=series.map(x=>{
 const r=evaluate(x);
 r.sensitivity=[2,3,4,5].map(k=>evaluate(x,k).metrics[3].mae);
 r.byH=[3,4,5].map(h=>score(r.long.filter(t=>t.h===h)));
 return r;
});
if(typeof module!=="undefined"){
 module.exports={series,names,fit,score,evaluate,results,simulate};
 if(require.main===module)console.log(JSON.stringify({results,sim:simulate(results)},null,2));
}
