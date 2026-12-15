/* Input is the filtered, trusted, synthetic dataset bundled with the app. */
(() => {
  const view = () => document.getElementById('view');
  const locale = () => t('en-IE', 'de-DE');
  const euros = cents => (cents / 100).toLocaleString(locale(), {style:'currency', currency:'EUR'});
  const category = id => t(DATA.categories[id], ['Elektronik','Metalle','Kunststoffe','Verpackung','Maschinenbau','Logistik'][id]);
  const po = row => 'PO-' + String(row[0]).padStart(5, '0');
  const ordered = row => row[5] * row[8];
  const accepted = row => Math.min(row[5], row[6]);
  const mismatch = row => row[7] !== accepted(row) || row[8] !== row[9];
  const variance = row => row[7] * row[9] - accepted(row) * row[8];
  const sum = (rows, fn) => rows.reduce((s, r) => s + fn(r), 0);
  const ratio = (a, b) => b ? a / b : 0;
  const percent = x => x.toLocaleString(locale(), {style:'percent',maximumFractionDigits:1});
  const tag = (label, tone = '') => `<span class="sl-tag ${tone}">${label}</span>`;
  const stats = list => `<div class="sl-stats">${list.map(([label,value,hint]) =>
    `<div class="panel"><span>${label}</span><strong>${value}</strong><small>${hint}</small></div>`).join('')}</div>`;
  const table = (labels, rows) => `<div class="sl-scroll"><table><thead><tr>${labels.map(h =>
    `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(cols =>
    `<tr>${cols.map(value => `<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const openButton = (id, name) => `<button class="sl-open" data-open="${id}">${name} <span aria-hidden="true">↗</span></button>`;
  const empty = () => `<p class="sl-help">${t('No matches. Try a different search or filter.', 'Keine Treffer. Suche oder Filter ändern.')}</p>`;

  function inspect(title, subtitle, body) {
    const dialog = document.createElement('dialog');
    dialog.className = 'sl-dialog';
    dialog.innerHTML = `<div class="sl-head"><h2>${title}</h2><button aria-label="${t('Close','Schließen')}">×</button></div>
      <p class="sl-help">${subtitle}</p>${body}`;
    document.body.append(dialog);
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  }

  function controls(name, search, options) {
    return `<div class="sl-head">
      <h2>${name}</h2>
      <input id="sl-search" type="search" placeholder="${search}" aria-label="${search}">
      <select id="sl-option" aria-label="${name}">${options.map((value,i)=>`<option value="${i}">${value}</option>`).join('')}</select>
      <button id="sl-csv">${t('Save CSV','CSV speichern')}</button>
    </div><div id="sl-table"></div>`;
  }

  function bindList(render, inspectRow) {
    const search = document.getElementById('sl-search');
    const select = document.getElementById('sl-option');
    const list = document.getElementById('sl-table');
    const refresh = () => render(search.value.trim().toLowerCase(), select.selectedIndex, list);
    search.oninput = select.onchange = refresh;
    list.onclick = e => {
      const btn = e.target.closest('[data-open]');
      if (btn) inspectRow(Number(btn.dataset.open));
    };
    refresh();
  }

  function bySupplier(rows) {
    const groups = DATA.suppliers.map((name,id)=>({name,id,lines:[],spend:0}));
    for (const r of rows) {
      groups[r[2]].lines.push(r);
      groups[r[2]].spend += ordered(r);
    }
    return groups.filter(s => s.lines.length).sort((a,b) => b.spend - a.spend);
  }

  window.renderSuppliers = rows => {
    const suppliers = bySupplier(rows);
    const total = sum(rows, ordered);
    for (const s of suppliers) {
      const a = s.lines;
      s.onTime = a.filter(r=>r[10]<=0).length / a.length;
      s.full = a.filter(r=>r[6]>=r[5]).length / a.length;
      s.clean = 1 - a.filter(mismatch).length / a.length;
      s.score = Math.round(60*s.onTime + 25*s.full + 15*s.clean);
    }
    const risk = s => s.score < 90 ? tag(t('High','Hoch'),'sl-danger') :
      s.score < 95 ? tag(t('Watch','Prüfen'),'sl-warn') : tag(t('Low','Gering'));
    const headers = [t('Supplier','Lieferant'), t('Orders','Bestellungen'), t('Spend','Volumen'),
      t('On time','Pünktlich'),t('In full','Vollständig'),t('Matched','Geprüft ohne Abweichung'),t('Score','Punkte')];
    view().innerHTML = `<div class="sl-wrap">${stats([
      [t('Active suppliers','Aktive Lieferanten'),num(suppliers.length),num(rows.length)+' '+t('orders','Bestellungen')],
      [t('Top 3 share','Anteil der Top 3'),percent(ratio(sum(suppliers.slice(0,3),s=>s.spend),total)),t('By order value','Nach Bestellwert')],
      [t('High risk','Hohes Risiko'),num(suppliers.filter(s=>s.score<90).length),t('Score below 90','Unter 90 Punkten')]
    ])}<section class="panel">
    ${controls(t('Supplier performance','Lieferantenbewertung'),t('Find supplier','Lieferant suchen'),
      [t('Highest spend','Höchstes Volumen'),t('Lowest score','Wenigste Punkte'),t('Highest score','Meiste Punkte')])}
    <p class="sl-help">${t('Score out of 100 • 60% on time, 25% in full, 15% matched invoices. High risk below 90, watch at 90–94.',
      'Maximal 100 Punkte • 60 % pünktlich, 25 % vollständig, 15 % korrekte Rechnungen. Hohes Risiko unter 90, prüfen bei 90–94.')}</p>
    </section></div>`;
    bindList((q,sort,list)=>{
      const shown = suppliers.filter(s=>s.name.toLowerCase().includes(q));
      if (sort) shown.sort((a,b)=>(sort===1?1:-1)*(a.score-b.score));
      list.innerHTML = !shown.length ? empty() : table([...headers,t('Risk','Risiko')],shown.map(s=>
        [openButton(s.id,s.name),num(s.lines.length),money(s.spend/100),percent(s.onTime),percent(s.full),percent(s.clean),
          `<b>${s.score}</b>`,risk(s)]));
      const save = document.getElementById('sl-csv');
      save.disabled = !shown.length;
      save.onclick = () => exportTable(headers, shown.map(s=>[s.name,s.lines.length,s.spend/100,
        s.onTime,s.full,s.clean,s.score]),'suppliers');
    },id=>{
      const s = suppliers.find(s=>s.id===id);
      const plants = DATA.plants.map((plant,i)=>{
        const orders = s.lines.filter(r=>r[3]===i);
        return [plant,orders.length,euros(sum(orders,ordered)),orders.filter(r=>r[10]>0).length,orders.filter(mismatch).length];
      }).filter(a=>a[1]);
      inspect(s.name,`${s.score}/100 · ${percent(ratio(s.spend,total))} ${t('of spend','des Volumens')}`,
        table([t('Plant','Werk'),headers[1],headers[2],t('Late','Verspätet'),t('Exceptions','Abweichungen')],plants));
    });
  };

  window.renderInvoices = rows => {
    const issues = rows.filter(mismatch).sort((a,b)=>Math.abs(variance(b))-Math.abs(variance(a)));
    const reasons = [t('All issues','Alle Fälle'),t('Quantity','Menge'),t('Price','Preis'),t('Both','Beides')];
    const reason = r => Number(r[7]!==accepted(r))+2*Number(r[8]!==r[9]);
    const headers = [t('Order','Bestellung'),t('Supplier','Lieferant'),t('Plant','Werk'),t('Issue','Ursache'),t('Expected','Erwartet'),t('Billed','Berechnet'),t('Difference','Differenz')];
    view().innerHTML = `<div class="sl-wrap">${stats([
      [t('Exceptions','Abweichungen'),num(issues.length),percent(ratio(issues.length,rows.length))+' '+t('of orders','der Bestellungen')],
      [t('Billed above expected','Mehrbetrag'),euros(sum(issues,r=>Math.max(0,variance(r)))),t('Potential overbilling','Möglicherweise zu viel berechnet')],
      [t('Largest difference','Größte Abweichung'),euros(issues.length ? variance(issues[0]) : 0),issues.length ? po(issues[0]) : '—']
    ])}<section class="panel">${controls(t('Invoice review','Rechnungsprüfung'),t('Order, supplier, plant','Bestellung, Lieferant, Werk'),reasons)}
    <p class="sl-help">${t('Expected value uses the lower of received and ordered quantities at the agreed unit price. Review any price or quantity difference before payment.',
    'Sollwert = kleinere Menge aus Eingang und Bestellung × vereinbarter Stückpreis. Mengen- und Preisabweichungen vor Zahlung prüfen.')}</p></section></div>`;
    bindList((q,filter,list)=>{
      const matched = issues.filter(r=>(!filter||reason(r)===filter) &&
        [po(r),DATA.suppliers[r[2]],DATA.plants[r[3]]].some(x=>x.toLowerCase().includes(q)));
      const save = document.getElementById('sl-csv');
      save.disabled = !matched.length;
      save.onclick = () => exportTable(headers,matched.map(r=>[po(r),DATA.suppliers[r[2]],DATA.plants[r[3]],
        reasons[reason(r)],accepted(r)*r[8]/100,r[7]*r[9]/100,variance(r)/100]),'invoice-exceptions');
      function page(start=0) {
        if (!matched.length) {list.innerHTML = empty(); return;}
        const current = matched.slice(start,start+10);
        list.innerHTML = table(headers,current.map(r=>[openButton(r[0],po(r)),DATA.suppliers[r[2]],DATA.plants[r[3]],
          tag(reasons[reason(r)],'sl-warn'),euros(accepted(r)*r[8]),euros(r[7]*r[9]),
          `<b class="${variance(r)>0?'sl-over':''}">${euros(variance(r))}</b>`])) +
          `<div class="sl-pages"><span aria-live="polite">${num(start+1)}–${num(start+current.length)} / ${num(matched.length)}</span>
          <button ${start?'':'disabled'}>${t('Previous','Zurück')}</button><button ${start+10>=matched.length?'disabled':''}>${t('Next','Weiter')}</button></div>`;
        const buttons = list.querySelectorAll('.sl-pages button');
        buttons[0].onclick = ()=>page(start-10);
        buttons[1].onclick = ()=>page(start+10);
      }
      page();
    },id=>{
      const r = issues.find(row=>row[0]===id);
      inspect(po(r)+' · '+DATA.suppliers[r[2]],DATA.plants[r[3]]+' · '+category(r[4])+' · '+r[1]+'/2025',
        table([t('Document','Beleg'),reasons[1],t('Unit price','Stückpreis'),t('Total','Gesamt')],[
          [t('Order','Bestellung'),num(r[5]),euros(r[8]),euros(ordered(r))],
          [t('Receipt','Wareneingang'),num(r[6]),'—','—'],
          [headers[4],num(accepted(r)),euros(r[8]),euros(accepted(r)*r[8])],
          [t('Invoice','Rechnung'),num(r[7]),euros(r[9]),euros(r[7]*r[9])]
        ])+`<p><strong>${headers[6]} · ${euros(variance(r))}</strong></p>`);
    });
  };

  window.renderScenario = rows => {
    const suppliers = bySupplier(rows);
    const total = sum(rows,ordered);
    const baseline = DATA.plants.map((_,i)=>sum(rows,r=>r[3]===i ? ordered(r) : 0));
    if (!suppliers.length) {view().innerHTML = empty(); return;}
    view().innerHTML = `<div class="sl-wrap">
      <section class="panel sl-inputs">
        <label>${t('Supplier','Lieferant')}<select id="sl-supplier">${suppliers.map(s=>`<option>${s.name}</option>`).join('')}</select></label>
        <label>${t('Price change','Preisänderung')} <output id="sl-percent" for="sl-price"></output>
          <input id="sl-price" type="range" min="-20" max="40" value="10" step="1">
        </label>
        <button id="sl-reset">${t('Reset','Zurücksetzen')}</button>
      </section>
      <div id="sl-result" class="sl-wrap"></div></div>`;
    const select = document.getElementById('sl-supplier');
    const price = document.getElementById('sl-price');
    const change = (cents,rate) => Math.sign(rate)*Math.round(cents*Math.abs(rate)/100);
    function update() {
      const supplier = suppliers[select.selectedIndex];
      const rate = Number(price.value);
      document.getElementById('sl-percent').textContent = (rate>0?'+':'')+percent(rate/100);
      const plants = DATA.plants.map((plant,i)=>{
        const spend = sum(supplier.lines,r=>r[3]===i ? ordered(r) : 0);
        return {plant,base:baseline[i],share:ratio(spend,baseline[i]),delta:change(spend,rate)};
      }).filter(a=>a.base).sort((a,b)=>b.share-a.share);
      const delta = sum(plants,p=>p.delta);
      const headers = [t('Plant','Werk'),t('Supplier share','Lieferantenanteil'),t('Exposure','Abhängigkeit'),
        t('Current spend','Ist-Volumen'),t('Change','Änderung'),t('New spend','Neues Volumen')];
      const risk = x => x>=.20 ? tag(t('High','Hoch'),'sl-danger') : x>=.10 ? tag(t('Watch','Prüfen'),'sl-warn') : tag(t('Low','Gering'));
      document.getElementById('sl-result').innerHTML = stats([
        [t('Selected supplier','Ausgewählter Lieferant'), euros(supplier.spend),percent(ratio(supplier.spend,total))+' '+t('of spend','des Volumens')],
        [t('Cost change','Kostenänderung'),euros(delta),percent(ratio(delta,total))+' '+t('of total spend','des Gesamtvolumens')],
        [t('New total','Neues Gesamtvolumen'),euros(total+delta),t('Base','Ausgangswert')+' · '+euros(total)]
      ]) + `<section class="panel">
        <div class="sl-head"><h2>${t('Price impact by plant','Preiseffekt je Werk')}</h2><button id="sl-csv">${t('Save CSV','CSV speichern')}</button></div>
        ${table(headers,plants.map(p=>[p.plant,`<span class="sl-meter"><i style="width:${100*p.share}%"></i></span>${percent(p.share)}`,
          risk(p.share),euros(p.base),euros(p.delta),euros(p.base+p.delta)]))}
        <p class="sl-help">${t('Exposure measures the supplier’s share of each plant’s spend. Watch from 10%, high from 20%. This scenario changes only that supplier’s prices and holds volumes fixed. Changes are rounded per plant.',
          'Der Lieferantenanteil am Bestellwert eines Werks bestimmt die Abhängigkeit. Ab 10 % prüfen, ab 20 % hoch. Nur die Preise dieses Lieferanten ändern sich bei gleichen Mengen. Rundung je Werk.')}</p>
        </section>`;
      document.getElementById('sl-csv').onclick = () => exportTable([t('Supplier','Lieferant'),'Δ %',headers[0],headers[1],...headers.slice(3)],
        plants.map(p=>[supplier.name,rate,p.plant,p.share,p.base/100,p.delta/100,(p.base+p.delta)/100]),'price-scenario');
    }
    select.onchange = price.oninput = update;
    document.getElementById('sl-reset').onclick = () => {select.selectedIndex=0;price.value=10;update();};
    update();
  };
})();
