'use strict';
const $ = selector => document.querySelector(selector);
let german=false, dark=false, page=0, quarter=0, plant=-1, category=-1, rows=DATA.rows;
const t=(en,de)=>german?de:en;
const local=()=>t('en-IE','de-DE');
const num=v=>v.toLocaleString(local());
const money=v=>v.toLocaleString(local(),{style:'currency',currency:'EUR'});
const pct=v=>v.toLocaleString(local(),{style:'percent',maximumFractionDigits:1});
const compact=v=>'€'+(v>=1e6?(v/1e6).toFixed(2)+t('M',' Mio.'):(v/1000).toFixed(1)+'k').replace('.',t('.',','));
const cats=()=>german?['Elektronik','Metalle','Kunststoffe','Verpackung','Maschinenbau','Logistik']:DATA.categories;
const paths=[
'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
'M3 21V8l9-5 9 5v13H3M8 11h1m6 0h1m-8 4h1m6 0h1M11 21v-3h2v3',
'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h6',
'M4 6h4m4 0h8M4 18h8m4 0h4M8 3v6h4V3zM12 15v6h4v-6z',
'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
'M18 5a8 9 0 1 0 0 14M3 10h11M3 14h11',
'M3 6l9-4 9 4v12l-9 4-9-4ZM3 6l9 5 9-5M12 11v11M7 4l9 5',
'M2 5h13v12H7m-4 0H2V5m13 4h4l3 4v4h-2m-4 0h-1M7 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0m13 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
'M12 3 2 21h20ZM12 10v4m0 3v.2',
'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0'
];
function icon(i){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'}
function exportTable(headers,arrays,filename){
 const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
 const csv=[headers,...arrays].map(r=>r.map(quote).join(',')).join('\r\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
 a.download=filename.replace(/\.csv$/i,'')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function orderExport(){
 const headings=t('Order,Month 2025,Supplier,Plant,Category,Ordered,Received,Invoiced,PO unit EUR,Invoice unit EUR,Delay days,Spend EUR','Bestellung,Monat 2025,Lieferant,Werk,Kategorie,Bestellt,Erhalten,Berechnet,Bestellpreis EUR,Rechnungspreis EUR,Verzug Tage,Volumen EUR').split(',');
 const labels=cats();
 exportTable(headings,rows.map(([id,m,s,p,c,q,r,i,a,b,d])=>[id,m,DATA.suppliers[s],DATA.plants[p],labels[c],q,r,i,(a/100).toFixed(2),(b/100).toFixed(2),d,(q*a/100).toFixed(2)]),'SupplyLens-2025');
}
function select(label,items,value,id){
 return '<select aria-label="'+label+'" id="'+id+'">'+items.map(([k,x])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+x+'</option>').join('')+'</select>';
}
function render(){
 document.documentElement.lang=t('en','de');
 document.body.classList.toggle('dark',dark);
 const tabs=t(['Overview','Suppliers','Invoices','Scenario lab'],['Übersicht','Lieferanten','Rechnungen','Simulation']);
 $('nav').innerHTML=tabs.map((x,i)=>'<button '+(i===page?'class="active" aria-current="page"':'')+'>'+icon(i)+x+'</button>').join('');
 $('nav').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>navigate(i));
 $('#lang').textContent=t('DE','EN');$('#lang').title=t('Deutsch','English');
 $('#theme').innerHTML=icon(dark?10:5);$('#theme').ariaLabel=dark?t('Light mode','Heller Modus'):t('Dark mode','Dunkler Modus');
 const titles=t(['Procurement overview','Supplier performance','Invoice review','Scenario lab'],['Einkaufsübersicht','Lieferantenbewertung','Rechnungsprüfung','Simulation']);
 const subtitles=t(['Track spend, delivery reliability and invoice exceptions.','Compare delivery, fulfilment and invoice accuracy.','Match purchase orders against receipts and invoices.','Model the impact of a supplier price change.'],['Ausgaben, Liefertreue und Rechnungsabweichungen im Überblick.','Lieferung, Vollständigkeit und Rechnungsqualität vergleichen.','Bestellungen, Wareneingänge und Rechnungen abgleichen.','Auswirkungen einer Preisänderung berechnen.']);
 $('#heading').innerHTML='<div><h1>'+titles[page]+'</h1><p>'+subtitles[page]+'</p></div><button class="primary">'+icon(4)+t('Export CSV','CSV exportieren')+'</button>';
 $('#heading button').onclick=orderExport;
 const options=(all,values)=>[[-1,all],...values.map((x,i)=>[i,x])];
 $('#filters').innerHTML=select(t('Due period','Lieferzeitraum'),[[0,t('Full year 2025','Gesamtjahr 2025')],...[1,2,3,4].map(i=>[i,'Q'+i+' 2025'])],quarter,'quarter')+select(t('Plant','Werk'),options(t('All plants','Alle Werke'),DATA.plants),plant,'plant')+select(t('Category','Kategorie'),options(t('All categories','Alle Kategorien'),cats()),category,'category')+((quarter||plant>=0||category>=0)?'<button class="link">'+t('Reset','Zurücksetzen')+'</button>':'')+'<span class="badge">'+t('Synthetic dataset','Synthetische Daten')+'</span>';
 $('#quarter').onchange=e=>{quarter=+e.target.value;render()};
 $('#plant').onchange=e=>{plant=+e.target.value;render()};
 $('#category').onchange=e=>{category=+e.target.value;render()};
 if($('#filters button'))$('#filters button').onclick=()=>{quarter=0;plant=category=-1;render()};
 rows=DATA.rows.filter(r=>(!quarter||Math.ceil(r[1]/3)===quarter)&&(plant<0||plant===r[3])&&(category<0||category===r[4]));
 [overview,renderSuppliers,renderInvoices,renderScenario][page](rows);
 $('footer').innerHTML='<span>SupplyLens · '+t('Synthetic orders by promised delivery date','Synthetische Bestellungen nach Liefertermin')+' · 2025</span><a href="orders.xlsx" download>'+t('All orders · Excel','Alle Bestellungen · Excel')+'</a><a href="https://github.com/isthatom">Omkar Gunjal ↗</a>';
}
function navigate(i){page=i;render();window.scrollTo(0,0)}
$('#lang').onclick=()=>{german=!german;render()};
$('#theme').onclick=()=>{dark=!dark;render()};
