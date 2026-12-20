'use strict';

const examples = {
  shift: ['8','8','P01 4 A\nP02 3 A\nP03 2 A\nP04 3 B!\nP05 2 B\nP06 2 -'],
  pairs: ['3','3','M01 2 -\nM02 2 -\nM03 2 -'],
  pinned: ['4','7','G01 3 A!\nG02 3 A!\nG03 2 B\nG04 1 -'],
  limit: ['80','0','TEAM 80 A\nSOLO 1 A'],
  tie: ['40','40',Array.from({length:80}, (_,i) => 'S' + (i+1) + ' 1 -').join('\n')]
};
const byId = id => document.getElementById(id);
const fields = ['left','right','bookings'].map(byId);
const scenario = byId('example');

function element(tag, text, css) {
  const item = document.createElement(tag);
  item.textContent = text;
  if (css) item.className = css;
  return item;
}

function renderVehicle(result, index) {
  const side = 'AB'[index];
  const load = result.seats[index];
  const cap = result.caps[index];
  const panel = element('section','','vehicle');
  const title = element('h3','Shuttle ' + side);
  title.append(element('span', load + ' / ' + cap + ' seats', load > cap ? 'over' : ''));
  const list = element('ul','');
  result.rows.forEach((row,i) => {
    if (result.path[i] !== side) return;
    const moved = row.origin !== '-' && row.origin !== side;
    const note = moved ? 'From ' + row.origin :
      row.locked ? 'Locked' : row.origin === '-' ? 'New' : 'Stays';
    const li = element('li','',moved ? 'moved' : '');
    li.append(element('strong',row.id), element('span',note),
      element('b',row.size + (row.size === 1 ? ' seat' : ' seats')));
    list.append(li);
  });
  panel.append(title);
  panel.append(load ? list : element('p','No parties'));
  if (load > cap) panel.append(element('b','Needs ' + (load-cap) + ' more', 'over'));
  return panel;
}

function explain(r) {
  const [lo,hi] = r.interval;
  let text = 'Shuttle A must carry ' + (lo===hi ? 'exactly '+lo : lo+'–'+hi) + ' people. ';
  if (lo>hi) text = 'Total demand exceeds capacity by ' + (lo-hi) + '. ';
  else if (r.extra) text += 'No reachable load falls inside that target. ';
  else text += 'The selected load of ' + r.seats[0] + ' fits. ';
  if (r.extra) {
    const changes = ['A','B'].map((s,i)=>r.need[i] ? s+' +'+r.need[i] : '').filter(Boolean);
    text += 'Minimum expansion for this preview — ' + changes.join(', ') + '.';
    if (r.seats.some(n=>n>80)) text += ' This preview exceeds the 80-seat limit.';
  }
  byId('reason').textContent = text;
  byId('loads').textContent = 'Possible loads for A including overflows — ' + r.loads.join(', ') + '.';
  const chart = byId('chart');
  chart.replaceChildren();
  // Keep the visual proof legible. The exact text list is always available.
  if (r.total<=80) {
    const possible = new Set(r.loads);
    for (let n=0; n<=r.total; n++) {
      const mark = element('span',String(n));
      if (possible.has(n)) mark.classList.add('possible');
      if (lo<=n && n<=hi) mark.classList.add('target');
      if (r.seats[0]===n) mark.classList.add('chosen');
      chart.append(mark);
    }
    chart.append(element('small','Filled = reachable   /   Outline = target   /   ★ = selected'));
  }
  if (r.extra) offerRepairs(r);
  byId('proof').hidden = false;
}

function offerRepairs(r) {
  byId('review').hidden = false;
  byId('alternatives').hidden = false;
  const menu = byId('expansion');
  const repair = byId('repair');
  const note = byId('limitNote');
  const available = r.repairs.length > 0;
  menu.hidden = byId('expandLabel').hidden = repair.hidden = !available;
  if (!available) {
    note.textContent = 'No expansion can fit all parties within the limit. Review the fleet or bookings.';
    return;
  }
  const [a,b] = r.repairs[0].caps;
  const extra = a + b - r.caps[0] - r.caps[1];
  note.textContent = extra > r.extra
    ? 'The smallest usable expansion needs ' + extra + ' more seats in total.'
    : r.repairs.length === 1 ? 'Only one minimum expansion fits.'
    : 'Each option adds the same number of seats. Fewest transfers first.';
  for (const {caps:[left,right]} of r.repairs) {
    menu.append(element('option', 'A · ' + left + '  /  B · ' + right));
  }
  const chosen = () => r.repairs[menu.selectedIndex];
  menu.onchange = () => {
    const {moved,count} = chosen();
    byId('impact').textContent = moved + (moved===1 ? ' transfer' : ' transfers') +
      ' · ' + count + (count==='1' ? ' optimal assignment' : ' optimal assignments');
  };
  menu.onchange();
  repair.textContent = 'Try expanded capacity (+' + extra + ')';
  repair.onclick = () => {
    const {caps} = chosen();
    fields[0].value = caps[0];
    fields[1].value = caps[1];
    scenario.value='custom';
    update();
    byId('run').focus();
    byId('outcome').scrollIntoView({block:'center'});
  };
}

function update() {
  for (const field of fields) field.removeAttribute('aria-invalid');
  const manifest = byId('manifest');
  manifest.replaceChildren();
  byId('proof').hidden = true;
  byId('review').hidden = true;
  byId('alternatives').hidden = true;
  byId('expansion').onchange = null;
  byId('expansion').replaceChildren();
  byId('impact').textContent = '';
  byId('repair').onclick = null;
  byId('repair').hidden = true;
  byId('legend').textContent = '';
  byId('print').disabled = true;
  let r;
  try {
    r = SeatWeave.plan(...fields.map(f=>f.value));
  } catch (error) {
    const i = error.message.includes('capacity A') ? 0 : error.message.includes('capacity B') ? 1 : 2;
    fields[i].setAttribute('aria-invalid','true');
    byId('state').textContent = 'Check input';
    byId('outcome').textContent = 'Plan unavailable';
    byId('summary').textContent = error.message;
    return;
  }

  byId('state').textContent = r.extra ? 'Over capacity · Preview only' : 'Fits both vehicles';
  byId('outcome').textContent = r.extra ? 'No whole-party fit' :
    r.moved ? r.moved + (r.moved===1 ? ' passenger moves' : ' passengers move') : 'No transfers needed';
  byId('summary').textContent = r.total + (r.total===1 ? ' traveller' : ' travellers') + ' · ' +
    r.rows.length + (r.rows.length===1 ? ' party' : ' parties') + ' · ' +
    (r.extra ? 'At least ' + r.extra + ' extra seat' + (r.extra===1?'':'s') + ' needed' : 'All parties intact');
  manifest.append(renderVehicle(r,0),renderVehicle(r,1));
  byId('legend').textContent = r.count + ' optimal ' + (r.count==='1'?'assignment':'assignments') +
    ' · ' + r.moved + ' changing vehicles' + (r.extra ? ' with extra capacity' : '');
  byId('print').disabled = r.extra>0;
  explain(r);
}

function loadScenario(name) {
  scenario.value = name;
  fields.forEach((field,i) => field.value=examples[name][i]);
  update();
}

for (const field of fields) field.addEventListener('input',()=> {
  scenario.value='custom';
  update();
});
scenario.addEventListener('change',()=>loadScenario(scenario.value));
byId('reset').onclick = ()=>loadScenario('shift');
byId('run').onclick = ()=> {
  update();
  const invalid = fields.find(field=>field.hasAttribute('aria-invalid'));
  if (invalid) invalid.focus();
  else byId('outcome').scrollIntoView({block:'center'});
};
byId('print').onclick = ()=>window.print();
document.querySelector('a[href="#guide"]').onclick = ()=>byId('guide').open=true;
loadScenario('shift');
