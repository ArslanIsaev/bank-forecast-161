"use strict";
const $=id=>document.getElementById(id);
let j=0,seed=161,sim=simulate(results);
const f=(v,d=2)=>v.toLocaleString("ru-RU",{minimumFractionDigits:d,maximumFractionDigits:d});
function table(head,rows,best=-1){
 return '<div class="scroll"><table><thead><tr>'+head.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr class="'+(i===best?'best':'')+'">'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function graph(){
 const s=results[j],pred=s.full.rows.map(t=>t.pred[s.best]),lo=sim.intervals.map(t=>t[j][0]),hi=sim.intervals.map(t=>t[j][2]);
 const W=Math.max(290,$("plot").clientWidth),H=W<550?255:330,L=j===0?62:46;
 const max=Math.max(...hi,...pred,...s.y),min=Math.min(0,...lo);
 const step=Math.ceil((max-min)/4/(j===0?1000:j===1?100:1))*(j===0?1000:j===1?100:1);
 const x=i=>L+i*(W-L-20)/23,y=v=>H-30-(H-56)*(v-min)/(4*step);
 const pts=(a,i)=>a.map((v,k)=>x(k+i)+','+y(v));
 const line=(a,i,col,dash)=>'<polyline points="'+pts(a,i).join(" ")+'" fill="none" stroke="'+col+'" stroke-width="2.7" stroke-dasharray="'+dash+'"/>'+a.map((v,k)=>'<circle cx="'+x(i+k)+'" cy="'+y(v)+'" r="3" fill="'+col+'"><title>'+(2007+i+k)+' — '+f(v)+' '+s.unit+'</title></circle>').join('');
 let svg='<svg role="img" aria-label="Динамика показателя '+s.name+' с 2007 по 2030 год" viewBox="0 0 '+W+' '+H+'" fill="#456066" font-size="12">';
 for(let k=0;k<=4;k++){
   const v=min+step*k;
   svg+='<path stroke="#e0e8e5" d="M'+L+' '+y(v)+'H'+(W-18)+'"/><text x="'+(L-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+f(v,min<0&&j===2?1:0)+'</text>';
 }
 for(const i of W<550?[0,6,12,18,23]:[0,3,6,9,12,15,18,21,23])svg+='<text x="'+x(i)+'" y="'+(H-8)+'" text-anchor="middle">'+(2007+i)+'</text>';
 svg+='<path d="M'+x(18)+' 21V'+(H-30)+'" stroke="#79918e" stroke-dasharray="3,4"/><polygon fill="#aedfd3" points="'+pts([s.y[18],...lo],18).concat(pts(hi,19).reverse()).join(" ")+'"/>';
 $("plot").innerHTML=svg+line(s.y,0,"#112f39","none")+line([s.y[18],...pred],18,"#006c5a","6,4")+'</svg>';
}
function compare(){
 const s=results[j],h=+$("horizon").value,rows=h===1?s.short:s.long.filter(t=>!h||t.h===h),m=score(rows);
 const win=m.map(o=>o.mae).indexOf(Math.min(...m.map(o=>o.mae)));
 $("rank").innerHTML=table([s.name+", "+(j===2?"п. п.":s.unit),"MAE","RMSE","Смещение"],m.map(v=>[v.name,f(v.mae),f(v.rmse),f(v.bias)]),win);
 $("method").textContent="Лидер на выбранном сроке — "+names[win]+". Число сравнений — "+rows.length+". Годы окончания обучения — "+(h===1?"2016–2024":"2016–2020")+". В итоговом прогнозе используется общий минимум MAE за 3–5 лет.";
 $("test").innerHTML=table(["Обучение до","Год","Факт",...names,"Ошибка лидера"],rows.map(t=>[t.origin,t.year,f(t.fact),...t.pred.map(v=>f(v)),f(t.pred[win]-t.fact)]));
 $("sens").innerHTML='<p>MAE для разных k на сроке 3–5 лет. Число соседей уточнялось на этих же данных, поэтому оценка преимущества может быть оптимистичной.</p>'+table(["k = 2","k = 3","k = 4","k = 5"],[s.sensitivity.map(v=>f(v))]);
}
function simulation(){
 $("factor").textContent=f(+$("scale").value,1)+" ×";
 $("seed").textContent="Начальное число генератора — "+seed+". Годы для выборки остатков — 2008–2025.";
 $("sim").innerHTML=table([results[j].name+", "+results[j].unit,"P10","Медиана","P90"],sim.intervals.map((a,i)=>[2026+i,...a[j].map(v=>f(v))]));
 $("first").innerHTML=table(["Год","Источник шока","База","Шок","Итог"],sim.example.map(t=>[t.year,t.draw,...Object.values(t.values[j]).map(v=>f(v))]));
 graph();
}
function show(){
 const s=results[j];
 [...$("tabs").children].forEach((el,i)=>el.setAttribute("aria-pressed",i===j));
 $("figures").innerHTML=s.full.rows.slice(2).map(t=>'<div>'+t.year+'<strong>'+f(t.pred[s.best])+'</strong>'+s.unit+'</div>').join("");
 $("reading").innerHTML='<b>'+names[s.best]+'</b>. '+["Тренд прибавляет 3 168,64 млрд ₽ в год. В 2028 году оценка ещё ниже факта 2025 года. Причина — быстрый рост в конце ряда, который сглаживает прямая.","Тренд прибавляет 81,64 млрд ₽ в год. Он сглаживает падение прибыли в 2022 году и последующее восстановление.","Четыре ближайших наблюдения дают среднее 4,65%. На следующем шаге сохраняется тот же набор соседей. Это свойство алгоритма, фактические цены могут меняться иначе."][j];
 $("steps").innerHTML=table(["Год","Подстановка","Результат"],s.full.rows.map(t=>[t.year,j<2?f(s.full.trend.a,5)+" + "+f(s.full.trend.b,5)+" × "+(t.year-2006):"("+t.near.map(v=>f(v.next,1)).join(" + ")+") / 4",f(t.pred[s.best])]));
 compare();simulation();
}
function rerun(){sim=simulate(results,+$("scale").value,seed);simulation()}
series.forEach((s,i)=>{const b=document.createElement("button");b.textContent=s.name;b.onclick=()=>{j=i;show()};$("tabs").append(b)});
$("horizon").onchange=compare;
$("scale").oninput=rerun;
$("random").onclick=()=>{seed=1+Math.floor(Math.random()*2147483645);rerun()};
$("reset").onclick=()=>{seed=161;$("scale").value=1;rerun()};
$("history").innerHTML=table(["Год","Активы, млрд ₽","Прибыль, млрд ₽","ИПЦ, %","Инфляция, %"],series[0].y.map((v,i)=>[2007+i,f(v,0),f(series[1].y[i],1),f(series[2].y[i]+100,1),f(series[2].y[i],1)]));
$("refs").innerHTML=sources.map(([name,url])=>'<li><a href="'+url+'" target="_blank" rel="noopener">'+name+'</a></li>').join("");
$("save").onclick=()=>{
 const rows=[["Показатель","Единица","Год","Модель","Прогноз","P10","P50","P90","Масштаб","Начальное число"]];
 results.forEach((s,i)=>s.full.rows.forEach((t,h)=>rows.push([s.name,s.unit,t.year,names[s.best],...[t.pred[s.best],...sim.intervals[h][i]].map(v=>v.toFixed(5).replace(".",",")),$("scale").value.replace(".",","),seed])));
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(t=>t.join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));a.download="forecast.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
window.addEventListener("resize",graph);show();
