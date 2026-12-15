function overview(data){
 const group=()=>({spend:0,count:0,late:0,flags:0});
 const monthly=Array.from({length:12},group), suppliers=DATA.suppliers.map(group),mix=cats().map(group),total=group();
 for(const r of data){
  const flag=r[7]!==Math.min(r[5],r[6])||r[8]!==r[9];
  for(const x of [monthly[r[1]-1],suppliers[r[2]],mix[r[4]],total]){
   x.spend+=r[5]*r[8];x.count++;x.flags+=+flag;x.late+=+(r[10]>0);
  }
 }
 const months=monthly.map((x,i)=>({...x,label:new Date(2025,i,1).toLocaleString(local(),{month:'short'})})).filter(x=>x.count);
 const colors=['#00846a','#49c6a7','#76a7ea','#9f8bde','#f4ba5e','#8296a4'];
 const onTime=x=>1-x.late/x.count;
 const cards=[
 [t('Total spend','Bestellvolumen'),compact(total.spend/100),money(total.spend/100),x=>x.spend],
 [t('Purchase orders','Bestellungen'),num(total.count),new Set(data.map(x=>x[2])).size+t(' suppliers',' Lieferanten'),x=>x.count],
 [t('On-time delivery','Liefertreue'),pct(onTime(total)),num(total.late)+t(' late deliveries',' verspätet'),onTime],
 [t('Invoice exceptions','Abweichungen'),num(total.flags),pct(total.flags/total.count)+t(' of orders',' der Bestellungen'),x=>x.flags]];
 const metrics=cards.map(([label,value,sub,fn],i)=>{
 const values=months.map(fn),low=Math.min(...values),span=Math.max(...values)-low||1,color=['var(--accent)','#568fd8','#129c83','#e99636'][i];
 const line=values.map((v,j)=>j*90/(values.length-1)+','+(29-25*(v-low)/span)).join(' ');
 return `<div class="panel kpi"><div class="metric"><span class="symbol" style="color:${color};background:color-mix(in srgb,${color} 12%,transparent)">${icon(i+6)}</span>${label}</div><div class="between"><strong>${value}</strong><svg class="spark" viewBox="-2 0 94 37" aria-hidden="true"><polygon points="0,36 ${line} 90,36" fill="${color}" opacity=".09"/><polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.3" stroke-linejoin="round"/></svg></div><small>${sub}</small></div>`
 }).join('');
 const max=Math.max(...months.map(x=>x.spend/100)), step=10**Math.floor(Math.log10(max/4)),limit=Math.ceil(max/4/step)*4*step,dx=540/months.length;
 const grid=Array.from({length:5},(_,i)=>`<text x="54" y="${204-i*47}" text-anchor="end">${compact(limit*i/4).replace('€0.0k','€0').replace('€0,0k','€0').replace('.00M','M').replace(',00 Mio.',' Mio.').replace(/([.,])0k/,'k')}</text><path d="M64 ${200-i*47}h540" stroke="var(--line)" stroke-dasharray="4 4"/>`).join('');
 const bars=months.map((x,i)=>{
 const h=188*x.spend/100/limit,w=Math.min(75,dx*.64);
 return `<g tabindex="0" data-idx="${i}" aria-label="${x.label} ${money(x.spend/100)}"><rect x="${64+dx*(i+.5)-w/2}" y="${200-h}" width="${w}" height="${h}" rx="5" fill="${x.spend/100===max?'#005b48':'#16aa89'}"/><text text-anchor="middle" x="${64+dx*(i+.5)}" y="224">${x.label}</text></g>`
 }).join('');
 let offset=0;
 const parts=mix.map((x,i)=>({...x,i,share:x.spend/total.spend})).filter(x=>x.count).sort((a,b)=>b.spend-a.spend);
 const arc=parts.map((x,j)=>{const start=offset;offset+=x.share*100;return colors[j]+' '+start+'% '+offset+'%'}).join(',');
 const legend=parts.map((x,j)=>`<button class="legend" title="${money(x.spend/100)}" data-cat="${x.i}"><i style="background:${colors[j]}"></i>${cats()[x.i]}<b>${pct(x.share)}</b></button>`).join('');
 const top=suppliers.map((x,i)=>({...x,i})).filter(x=>x.count).sort((a,b)=>b.late-a.late).slice(0,5);
 $('#view').innerHTML=`<section class="metrics">${metrics}</section><section class="plots"><div class="panel"><div class="between"><h2>${t('Monthly spend','Monatliches Volumen')}</h2><small id="amount">EUR</small></div><svg class="chart" viewBox="0 0 610 235">${grid}${bars}</svg></div>
 <div class="panel"><h2>${t('Spend by category','Volumen je Kategorie')}</h2><div class="pair"><div class="ring" style="background:conic-gradient(${arc})"><div><small>${t('Total','Gesamt')}</small><strong>${compact(total.spend/100)}</strong></div></div><div class="keys">${legend}</div></div></div></section>
 <section class="panel"><div class="between"><h2>${t('Most late deliveries','Meiste verspätete Lieferungen')}</h2><button class="link" id="more">${t('View suppliers','Lieferanten ansehen')} →</button></div><div class="scroll"><table class="list"><thead><tr>${t(['Supplier','Orders','Late deliveries','On time','Invoice exceptions','Spend'],['Lieferant','Bestellungen','Verspätet','Pünktlich','Abweichungen','Volumen']).map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${top.map(x=>`<tr><td><b>${DATA.suppliers[x.i]}</b></td><td>${num(x.count)}</td><td>${num(x.late)}</td><td>${pct(onTime(x))}</td><td>${num(x.flags)}</td><td>${money(x.spend/100)}</td></tr>`).join('')}</tbody></table></div></section>`;
 $('#more').onclick=()=>navigate(1);
 document.querySelectorAll('.legend').forEach(el=>el.onclick=()=>{category=+el.dataset.cat;render()});
 document.querySelectorAll('.chart g').forEach(el=>{
 const x=months[+el.dataset.idx];
 el.onfocus=el.onmouseenter=()=>$('#amount').textContent=x.label+' · '+money(x.spend/100);
 el.onblur=el.onmouseleave=()=>$('#amount').textContent='EUR';
 });
}
render();
