import { OFFICIAL_DOMESTIC, officialDomesticTariff, calculateBill, fmtMoney, tariffForMonth, validateSlabs } from './tariff.js';
import { loadHistory, loadTariffs, saveHistory, saveTariffs } from './storage.js';

const byId = id => document.getElementById(id);
const DISCOMS = ['APSPDCL', 'APCPDCL', 'APEPDCL'];
const currency0 = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
const monthLabel = value => { if (!value) return 'Billing period'; const [y,m] = value.split('-').map(Number); return new Date(y,m-1,1).toLocaleDateString('en-IN',{month:'long',year:'numeric'}); };
const dateStamp = () => new Date().toISOString();
let tariffs = loadTariffs();
if (!tariffs) {
  tariffs = DISCOMS.map(discom => officialDomesticTariff(discom));
  saveTariffs(tariffs);
} else {
  let migrated = false;
  tariffs = tariffs.map(tariff => {
    if (!tariff.official || !tariff.id?.startsWith('aperc-domestic-')) return tariff;
    migrated = true;
    return officialDomesticTariff(tariff.discom);
  });
  if (migrated) saveTariffs(tariffs);
}
let history = loadHistory();
let editingHistoryId = null;
let currentResult = null;
let toastTimer;

function showToast(message) { const toast = byId('toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600); }
function setPage(name) {
  document.querySelectorAll('.page').forEach(page => page.classList.toggle('active', page.id === `page-${name}`));
  document.querySelectorAll('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.page === name));
  byId('breadcrumb').textContent = ({ dashboard:'Overview', calculate:'Calculate bill', history:'Billing history', settings:'Tariff settings', result:'Bill estimate' })[name] || 'Overview';
  byId('sidebar').classList.remove('open');
  if (name === 'dashboard') renderDashboard();
  if (name === 'history') renderHistory();
  if (name === 'settings') renderTariffs();
  window.scrollTo({ top:0, behavior:'smooth' });
}
function populatedCategories() { return [...new Set(tariffs.map(t => t.category))].sort(); }
function refreshCategorySelect(preferred) {
  const select = byId('categorySelect'); const categories = populatedCategories();
  select.innerHTML = `<option value="">Select a category</option>${categories.map(category => `<option value="${esc(category)}">${esc(category)}</option>`).join('')}`;
  if (preferred && categories.includes(preferred)) select.value = preferred;
  if (categories.length === 1 && !preferred) select.value = categories[0];
  updateTariffHint();
}
function selectedTariff() { return tariffForMonth(tariffs, byId('billingMonth').value, byId('categorySelect').value, byId('discomSelect').value); }
function updateTariffHint() {
  const tariff = selectedTariff();
  byId('categoryHelp').textContent = tariff ? `${tariff.discom} · effective ${tariff.effectiveFrom} to ${tariff.effectiveTo || 'current'}` : 'Tariff configuration required for this category, DISCOM and month.';
  byId('categoryHelp').style.color = tariff ? '' : '#c26a61';
}
function updateUnits() {
  const a = byId('previousReading').value, b = byId('presentReading').value;
  const live = byId('liveUnits');
  if (a !== '' && b !== '' && Number(b) >= Number(a)) { byId('liveUnitsValue').textContent = `${Number(b)-Number(a)} kWh`; live.classList.add('has-value'); }
  else { byId('liveUnitsValue').textContent = '—'; live.classList.remove('has-value'); }
}
function renderGuide() {
  const recentDiscom=history.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]?.discom;
  const currentDiscom=recentDiscom||byId('discomSelect').value;
  const t = tariffs.find(x => x.official && x.discom===currentDiscom && x.category === 'Domestic · LT') || tariffs.find(x => x.official && x.category === 'Domestic · LT') || OFFICIAL_DOMESTIC;
  byId('guideSlabs').innerHTML = t.slabs.slice(0,6).map(s => `<div class="guide-item"><span>${s.end == null ? `${s.start}+ units` : `${s.start}–${s.end} units`}</span><b>${fmtMoney(s.rate)} <small>/ unit</small></b></div>`).join('');
}
function renderDashboard() {
  const latest = history.slice().sort((a,b) => b.createdAt.localeCompare(a.createdAt))[0];
  const category = latest?.category || (tariffs.some(t=>t.category==='Domestic · LT') ? 'Domestic · LT' : 'Tariff setup needed');
  const currentTariff = latest?.tariff || tariffs.find(t=>t.category===category);
  byId('heroCategory').textContent = category;
  byId('heroTariff').textContent = currentTariff ? `${currentTariff.discom} · effective ${currentTariff.effectiveFrom} – ${currentTariff.effectiveTo || 'current'}` : 'Add a tariff configuration to begin';
  byId('heroAmount').textContent = latest ? currency0(latest.bill.total) : '—';
  byId('heroMonth').textContent = latest ? monthLabel(latest.month) : 'No calculation yet';
  byId('heroUnits').textContent = latest ? `${latest.bill.units} kWh` : '—';
  byId('snapshotUnits').textContent = latest ? latest.bill.units : '—';
  byId('snapshotAmount').textContent = latest ? currency0(latest.bill.total) : '—';
  byId('snapshotReading').textContent = latest ? Number(latest.present).toLocaleString('en-IN') : '—';
  byId('snapshotMonth').textContent = latest ? monthLabel(latest.month) : 'Present reading';
  byId('usageNote').textContent = latest ? `From ${Number(latest.previous).toLocaleString('en-IN')} to ${Number(latest.present).toLocaleString('en-IN')}` : 'Your latest recorded consumption';
  const recent = history.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,4);
  byId('recentList').innerHTML = recent.length ? recent.map(item => `<div class="recent-row"><span class="month-icon">${esc(new Date(`${item.month}-01T00:00:00`).toLocaleDateString('en-IN',{month:'short'}).toUpperCase())}</span><div><span class="recent-name">${esc(monthLabel(item.month))}</span><span class="recent-meta">${esc(item.category)} · ${esc(item.discom)}</span></div><span class="recent-units">${item.bill.units} units</span><span class="recent-amount">${currency0(item.bill.total)}</span></div>`).join('') : '<div class="empty-small">Saved calculations will appear here.</div>';
  renderGuide();
}
function billBreakdownMarkup(item) {
  const bill = item.bill;
  const rows = [ ['Energy charges',bill.energy], ['Fixed charges',bill.fixed], ['Customer charges',bill.customer], ['FPPCA',bill.fppca], ['Electricity duty',bill.duty], ['Other charges',bill.other], ['Subsidy',bill.subsidy ? -bill.subsidy : 0], ['Adjustments',bill.adjustments] ];
  const slabRows = bill.slabBreakdown.map(slab=>`<div class="breakdown-row slab-detail"><span>${slab.units} units × ${fmtMoney(slab.rate)} / unit</span><b>${fmtMoney(slab.charge)}</b></div>`).join('');
  const missing = [['FPPCA',bill.fppca],['Electricity duty',bill.duty],['Other charges',bill.other],['Adjustments',bill.adjustments]].filter(([,value])=>value==null).map(([label])=>label);
  return `<div class="result-header"><div><div class="eyebrow">BILL ESTIMATE · ${esc(monthLabel(item.month).toUpperCase())}</div><h1>Your electricity estimate<span class="heading-dot">.</span></h1></div><div class="result-actions"><button class="button button-quiet" id="shareBill">↗ Share</button><button class="button button-quiet" id="downloadBill">↓ Download PDF</button></div></div>
    <div class="result-hero"><div><div class="eyebrow">ESTIMATED BILL AMOUNT</div><div class="result-amount">${currency0(bill.total)}</div><div class="result-total-label">Estimate · not an official utility bill</div></div><div class="result-units"><b>${bill.units}</b><span>UNITS CONSUMED</span></div></div>
    <div class="result-layout"><div><section class="panel breakdown-panel"><h2>Charge breakdown</h2>${rows.map(([label,value])=>`<div class="breakdown-row"><span>${label}</span><b>${value == null ? 'Not included' : fmtMoney(value)}</b></div>${label==='Energy charges'?slabRows:''}`).join('')}<div class="breakdown-row total"><span>Estimated total</span><b>${currency0(bill.total)}</b></div><div class="result-meta"><div><span>Previous reading</span><b>${Number(item.previous).toLocaleString('en-IN')} kWh</b></div><div><span>Present reading</span><b>${Number(item.present).toLocaleString('en-IN')} kWh</b></div><div><span>Sanctioned load</span><b>${item.load ? `${item.load} kW` : 'Fixed bill charge'}</b></div></div><div class="result-note">${missing.length ? `${missing.join(', ')} ${missing.length===1?'is':'are'} not included because those values are not configured for this tariff.` : 'All bill components are configured for this estimate.'} Tariff source: <a href="${esc(item.tariff.source)}" target="_blank" rel="noreferrer">${esc(item.tariff.discom)} tariff order ↗</a></div></section></div>
      <aside class="panel result-side"><h3>Calculation saved</h3><p>This estimate is stored in billing history on this device with its tariff snapshot.</p><button class="button button-primary" id="saveResult">✓ Saved to history</button><button class="button button-quiet" id="againResult">Calculate again</button><button class="button button-quiet" id="viewHistoryResult">View billing history</button></aside></div>`;
}
function showResult(item) {
  currentResult = item;
  byId('resultContent').innerHTML = billBreakdownMarkup(item);
  setPage('result');
  byId('downloadBill').addEventListener('click',()=>window.print());
  byId('shareBill').addEventListener('click',async()=>{
    const text = `Current bill estimate · ${monthLabel(item.month)}\n${item.bill.units} units · ${currency0(item.bill.total)}\nEstimate only; external charges may apply.`;
    try { if (navigator.share) await navigator.share({ title:'Electricity bill estimate', text }); else if (navigator.clipboard) { await navigator.clipboard.writeText(text); showToast('Estimate details copied to clipboard.'); } else showToast('Sharing is not available in this browser.'); } catch (error) { if (error.name !== 'AbortError') showToast('Could not share this estimate.'); }
  });
  byId('againResult').addEventListener('click',()=>{ editingHistoryId=null; byId('billForm').reset(); byId('billingMonth').value=new Date().toISOString().slice(0,7); byId('previousReading').value=history.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]?.present ?? ''; updateUnits(); updateTariffHint(); setPage('calculate'); });
  byId('viewHistoryResult').addEventListener('click',()=>setPage('history'));
}
function renderHistory(search='') {
  const query = search.trim().toLowerCase();
  const items = history.slice().sort((a,b)=>b.month.localeCompare(a.month)||b.createdAt.localeCompare(a.createdAt)).filter(item=>`${item.month} ${monthLabel(item.month)} ${item.category} ${item.discom}`.toLowerCase().includes(query));
  byId('historyCount').textContent = `${history.length} calculation${history.length===1?'':'s'}`;
  if (!items.length) { byId('historyTableWrap').innerHTML = `<div class="history-empty">${history.length?'No calculations match your search.':'No saved calculations yet. Your first estimate will show up here.'}</div>`; return; }
  byId('historyTableWrap').innerHTML = `<table class="history-table"><thead><tr><th>BILLING MONTH</th><th>CATEGORY / DISCOM</th><th>PREVIOUS</th><th>PRESENT</th><th>UNITS</th><th>ESTIMATE</th><th>STATUS</th><th></th></tr></thead><tbody>${items.map(item=>`<tr><td><span class="table-month"><span class="month-icon">${esc(monthLabel(item.month).slice(0,3).toUpperCase())}</span>${esc(monthLabel(item.month))}</span></td><td>${esc(item.category)}<br><small>${esc(item.discom)}</small></td><td>${Number(item.previous).toLocaleString('en-IN')}</td><td>${Number(item.present).toLocaleString('en-IN')}</td><td>${item.bill.units} kWh</td><td><b>${currency0(item.bill.total)}</b></td><td><span class="status-badge">Estimate</span></td><td><div class="row-actions"><button data-action="view" data-id="${esc(item.id)}">View</button><button data-action="edit" data-id="${esc(item.id)}">Edit</button><button class="delete-action" data-action="delete" data-id="${esc(item.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table>`;
  byId('historyTableWrap').querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>historyAction(button.dataset.action,button.dataset.id)));
}
function historyAction(action,id) {
  const item=history.find(row=>row.id===id); if(!item)return;
  if(action==='view') showResult(item);
  if(action==='edit') {
    editingHistoryId=id; refreshCategorySelect(item.category); byId('previousReading').value=item.previous; byId('presentReading').value=item.present; byId('billingMonth').value=item.month; byId('sanctionedLoad').value=item.load; byId('discomSelect').value=item.discom; updateUnits(); updateTariffHint(); setPage('calculate');
  }
  if(action==='delete'&&confirm(`Delete the ${monthLabel(item.month)} calculation?`)) { history=history.filter(row=>row.id!==id); saveHistory(history); renderHistory(byId('historySearch').value); renderDashboard(); showToast('Calculation deleted.'); }
}
function renderTariffs() {
  byId('tariffCount').textContent=tariffs.length;
  byId('tariffList').innerHTML=tariffs.length?tariffs.map(t=>`<article class="tariff-card"><div class="tariff-card-top"><div class="tariff-title"><span class="tariff-symbol">ϟ</span><div><h3>${esc(t.category)}</h3><p>${esc(t.discom)} · ${t.official?'APERC official schedule':'Custom configuration'}</p></div></div><div class="tariff-actions"><button data-tariff-action="edit" data-id="${esc(t.id)}">Edit</button><button class="delete-action" data-tariff-action="delete" data-id="${esc(t.id)}">Delete</button></div></div><div class="tariff-meta"><span>Effective dates<b>${esc(t.effectiveFrom)} – ${esc(t.effectiveTo||'Open')}</b></span><span>Fixed charge<b>${t.fixedCharge==null?`${fmtMoney(t.fixedPerKw)} / kW`: `${fmtMoney(t.fixedCharge)} / bill`}</b></span><span>Source<b>${t.official?'Official APERC order':'User supplied'}</b></span></div><div class="tariff-slabs">${t.slabs.map(s=>`<span class="slab-chip">${s.start}–${s.end??'∞'} units · ${fmtMoney(s.rate)}</span>`).join('')}</div></article>`).join(''):'<div class="history-empty">No tariffs configured. Add a source-backed configuration to calculate a bill.</div>';
  byId('tariffList').querySelectorAll('[data-tariff-action]').forEach(button=>button.addEventListener('click',()=>tariffAction(button.dataset.tariffAction,button.dataset.id)));
  refreshCategorySelect(byId('categorySelect').value);
}
function tariffAction(action,id) {
  const tariff=tariffs.find(t=>t.id===id); if(!tariff)return;
  if(action==='edit') openTariffDialog(tariff);
  if(action==='delete'&&confirm(`Delete ${tariff.category} for ${tariff.discom}? Existing calculation snapshots will stay unchanged.`)) { tariffs=tariffs.filter(t=>t.id!==id); saveTariffs(tariffs); renderTariffs(); renderDashboard(); showToast('Tariff configuration deleted.'); }
}
function addSlabRow(slab={start:'',end:'',rate:''}) {
  const row=document.createElement('div'); row.className='slab-row';
  row.innerHTML=`<input aria-label="Slab start unit" type="number" min="1" step="1" placeholder="Start unit" value="${esc(slab.start)}"><input aria-label="Slab end unit; leave blank for open-ended" type="number" min="1" step="1" placeholder="End (blank = ∞)" value="${slab.end==null?'':esc(slab.end)}"><input aria-label="Rate per unit" type="number" min="0" step="0.01" placeholder="₹ / unit" value="${esc(slab.rate)}"><button class="slab-remove" type="button" aria-label="Remove slab">×</button>`;
  row.querySelector('button').addEventListener('click',()=>row.remove()); byId('slabRows').append(row);
}
function addCustomerBandRow(band={start:'',end:'',charge:''}) {
  const row=document.createElement('div'); row.className='slab-row customer-band-row';
  row.innerHTML=`<input aria-label="Customer band start units" type="number" min="0" step="1" placeholder="From units" value="${esc(band.start)}"><input aria-label="Customer band end units" type="number" min="0" step="1" placeholder="To units (blank = ∞)" value="${band.end==null?'':esc(band.end)}"><input aria-label="Monthly customer charge" type="number" min="0" step="0.01" placeholder="₹ / month" value="${esc(band.charge)}"><button class="slab-remove" type="button" aria-label="Remove customer charge band">×</button>`;
  row.querySelector('button').addEventListener('click',()=>row.remove()); byId('customerBandRows').append(row);
}
function addSubsidyBandRow(band={start:'',end:'',rate:''}) {
  const row=document.createElement('div'); row.className='slab-row subsidy-band-row';
  row.innerHTML=`<input aria-label="Subsidy band start units" type="number" min="1" step="1" placeholder="From units" value="${esc(band.start)}"><input aria-label="Subsidy band end units" type="number" min="1" step="1" placeholder="To units (blank = ∞)" value="${band.end==null?'':esc(band.end)}"><input aria-label="Subsidy amount per unit" type="number" min="0" step="0.01" placeholder="₹ subsidy / unit" value="${esc(band.rate)}"><button class="slab-remove" type="button" aria-label="Remove subsidy band">×</button>`;
  row.querySelector('button').addEventListener('click',()=>row.remove()); byId('subsidyBandRows').append(row);
}
function addMonthlyOverrideRow(month='', values={}, source='') {
  const row=document.createElement('div'); row.className='slab-row monthly-override-row'; row.dataset.source=source;
  row.innerHTML=`<input aria-label="Billing month for monthly charge override" type="month" value="${esc(month)}"><input aria-label="FPPCA fixed amount for this month" type="number" step="0.01" placeholder="FPPCA ₹" value="${values.fppcaFixed==null?'':esc(values.fppcaFixed)}"><input aria-label="Adjustment amount for this month" type="number" step="0.01" placeholder="Adjustment ₹" value="${values.adjustmentFixed==null?'':esc(values.adjustmentFixed)}"><button class="slab-remove" type="button" aria-label="Remove monthly override">×</button>`;
  row.querySelector('button').addEventListener('click',()=>row.remove()); byId('monthlyOverrideRows').append(row);
}
function ensureTariffChargeEditors() {
  if(byId('customerBandRows')) return;
  const energyEditor=byId('tariffForm').querySelector('.slab-editor');
  const customer=document.createElement('section'); customer.className='slab-editor';
  customer.innerHTML='<div class="slab-editor-head"><div><b>Customer charge bands</b><small>One monthly charge is selected from total units.</small></div><button type="button" class="add-slab" id="addCustomerBand">＋ Add band</button></div><div id="customerBandRows"></div>';
  const monthly=document.createElement('section'); monthly.className='slab-editor';
  monthly.innerHTML='<div class="slab-editor-head"><div><b>Month-specific FPPCA / adjustment</b><small>Use amounts printed for that billing month.</small></div><button type="button" class="add-slab" id="addMonthlyOverride">＋ Add month</button></div><div id="monthlyOverrideRows"></div>';
  const subsidy=document.createElement('section'); subsidy.className='slab-editor';
  subsidy.innerHTML='<div class="slab-editor-head"><div><b>Subsidy bands</b><small>Per-unit credit bands; leave empty for a flat subsidy.</small></div><button type="button" class="add-slab" id="addSubsidyBand">＋ Add band</button></div><div id="subsidyBandRows"></div>';
  const dutyPerUnit=document.createElement('label'); dutyPerUnit.className='field'; dutyPerUnit.innerHTML='<span>Electricity duty per unit (₹)</span><input id="tariffDutyUnit" type="number" min="0" step="0.001">';
  const dutyFixed=byId('tariffDutyFixed').closest('.field'); dutyFixed.after(dutyPerUnit);
  energyEditor.before(customer,subsidy,monthly);
  byId('addCustomerBand').addEventListener('click',()=>addCustomerBandRow());
  byId('addSubsidyBand').addEventListener('click',()=>addSubsidyBandRow());
  byId('addMonthlyOverride').addEventListener('click',()=>addMonthlyOverrideRow());
}
function validateCustomerBands(bands) {
  if(!bands.length) return null;
  const sorted=[...bands].sort((a,b)=>a.start-b.start);
  if(sorted[0].start!==0) return 'Customer charge bands must begin at 0 units.';
  for(let i=0;i<sorted.length;i++) {
    const band=sorted[i];
    if(!Number.isFinite(band.charge)||band.charge<0) return 'Customer charges must be valid non-negative amounts.';
    if(band.end!=null&&(!Number.isInteger(band.end)||band.end<band.start)) return 'Customer band end must be at or after its start.';
    if(i<sorted.length-1&&(band.end==null||band.end+1!==sorted[i+1].start)) return 'Customer bands must be continuous and non-overlapping.';
  }
  if(sorted.at(-1).end!=null) return 'The final customer band must be open-ended.';
  return null;
}
function openTariffDialog(tariff=null) {
  ensureTariffChargeEditors();
  byId('tariffForm').reset(); byId('slabRows').innerHTML=''; byId('customerBandRows').innerHTML=''; byId('subsidyBandRows').innerHTML=''; byId('monthlyOverrideRows').innerHTML=''; byId('tariffId').value=tariff?.id||'';
  byId('dialogTitle').textContent=tariff?'Edit tariff':'Add tariff';
  if(tariff) {
    byId('tariffDiscom').value=tariff.discom; byId('tariffCategory').value=tariff.category; byId('tariffFrom').value=tariff.effectiveFrom; byId('tariffTo').value=tariff.effectiveTo||'';
    byId('tariffFixedBill').value=tariff.fixedCharge??''; byId('tariffFixed').value=tariff.fixedPerKw??0; byId('tariffLoad').value=tariff.sanctionedLoadKw??''; byId('tariffFixedAbove').value=tariff.fixedPerKwAboveThreshold??0; byId('tariffFixedThreshold').value=tariff.fixedRateThresholdKw??75; byId('tariffCustomer').value=tariff.customerCharge??0; byId('tariffDuty').value=tariff.dutyPercent??''; byId('tariffDutyFixed').value=tariff.dutyFixed??''; byId('tariffDutyUnit').value=tariff.dutyPerUnit??'';
    byId('tariffOther').value=tariff.otherPerUnit??''; byId('tariffOtherFixed').value=tariff.otherFixed??''; byId('tariffFppca').value=tariff.fppcaPerUnit??''; byId('tariffFppcaFixed').value=tariff.fppcaFixed??''; byId('tariffSubsidy').value=tariff.subsidy??0; byId('tariffSubsidyUnit').value=tariff.subsidyPerUnit??0; byId('tariffAdjustment').value=tariff.adjustmentPerUnit??''; byId('tariffAdjustmentFixed').value=tariff.adjustmentFixed??''; byId('tariffSource').value=tariff.source||'';
    tariff.slabs.forEach(slab=>addSlabRow(slab));
    (tariff.customerSlabs||[]).forEach(band=>addCustomerBandRow(band));
    (tariff.subsidySlabs||[]).forEach(band=>addSubsidyBandRow(band));
    Object.entries(tariff.monthlyOverrides||{}).forEach(([month,values])=>addMonthlyOverrideRow(month,values,values.source||''));
  } else { byId('tariffFrom').value=new Date().toISOString().slice(0,10); addSlabRow({start:1,end:null,rate:''}); }
  byId('tariffDialog').showModal();
}
function saveTariffFromForm(event) {
  event.preventDefault();
  const rows=[...byId('slabRows').querySelectorAll('.slab-row')].map(row=>({start:Number(row.children[0].value),end:row.children[1].value===''?null:Number(row.children[1].value),rate:Number(row.children[2].value)}));
  const error=validateSlabs(rows); if(error){showToast(error);return;}
  const customerBands=[...byId('customerBandRows').querySelectorAll('.customer-band-row')].map(row=>({start:Number(row.children[0].value),end:row.children[1].value===''?null:Number(row.children[1].value),charge:Number(row.children[2].value)}));
  const customerError=validateCustomerBands(customerBands); if(customerError){showToast(customerError);return;}
  const subsidyBands=[...byId('subsidyBandRows').querySelectorAll('.subsidy-band-row')].map(row=>({start:Number(row.children[0].value),end:row.children[1].value===''?null:Number(row.children[1].value),rate:Number(row.children[2].value)}));
  if(subsidyBands.length){const subsidyError=validateSlabs(subsidyBands);if(subsidyError){showToast(`Subsidy bands: ${subsidyError}`);return;}}
  const monthlyOverrides={};
  for(const row of byId('monthlyOverrideRows').querySelectorAll('.monthly-override-row')) {
    const month=row.children[0].value;
    if(!month){showToast('Choose a month for each monthly charge override.');return;}
    if(monthlyOverrides[month]){showToast('Each billing month can have one monthly override.');return;}
    monthlyOverrides[month]={fppcaFixed:row.children[1].value===''?null:Number(row.children[1].value),adjustmentFixed:row.children[2].value===''?null:Number(row.children[2].value),source:row.dataset.source||'User configured bill value'};
  }
  const from=byId('tariffFrom').value,to=byId('tariffTo').value;
  if(to&&to<from){showToast('Effective-to date must be on or after the start date.');return;}
  const existingId=byId('tariffId').value;
  const valueOrNull=id=>byId(id).value===''?null:Number(byId(id).value);
  const record={id:existingId||`tariff-${crypto.randomUUID()}`,discom:byId('tariffDiscom').value,category:byId('tariffCategory').value.trim(),effectiveFrom:from,effectiveTo:to||null,fixedCharge:valueOrNull('tariffFixedBill'),fixedPerKw:Number(byId('tariffFixed').value||0),sanctionedLoadKw:valueOrNull('tariffLoad'),fixedPerKwAboveThreshold:Number(byId('tariffFixedAbove').value||0),fixedRateThresholdKw:Number(byId('tariffFixedThreshold').value||Infinity),customerCharge:Number(byId('tariffCustomer').value||0),customerSlabs:customerBands.length?customerBands:null,dutyPercent:valueOrNull('tariffDuty'),dutyPerUnit:valueOrNull('tariffDutyUnit'),dutyFixed:valueOrNull('tariffDutyFixed'),otherPerUnit:valueOrNull('tariffOther'),otherFixed:valueOrNull('tariffOtherFixed'),fppcaPerUnit:valueOrNull('tariffFppca'),fppcaFixed:valueOrNull('tariffFppcaFixed'),subsidy:Number(byId('tariffSubsidy').value||0),subsidyPerUnit:Number(byId('tariffSubsidyUnit').value||0),subsidySlabs:subsidyBands.length?subsidyBands:null,monthlyOverrides,adjustmentPerUnit:valueOrNull('tariffAdjustment'),adjustmentFixed:valueOrNull('tariffAdjustmentFixed'),source:byId('tariffSource').value.trim(),slabs:rows,rounding:'paise',official:false};
  const conflict=tariffs.find(t=>t.id!==record.id&&t.discom===record.discom&&t.category===record.category&&t.effectiveFrom<= (record.effectiveTo||'9999-12-31') && (t.effectiveTo||'9999-12-31')>=record.effectiveFrom);
  if(conflict){showToast('This category and DISCOM already have an overlapping effective date.');return;}
  if(existingId) tariffs=tariffs.map(t=>t.id===existingId?record:t); else tariffs=[...tariffs,record];
  saveTariffs(tariffs); byId('tariffDialog').close(); renderTariffs(); renderDashboard(); showToast('Tariff configuration saved.');
}
function populatePrevIfAvailable() { if(byId('previousReading').value!=='')return; const latest=history.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]; if(latest)byId('previousReading').value=latest.present; updateUnits(); }
function submitBill(event) {
  event.preventDefault(); const error=byId('formError'); error.textContent='';
  const tariff=selectedTariff();
  if(!tariff){error.textContent='Tariff configuration required for this category, DISCOM and billing month.';return;}
  if(byId('presentReading').value===''||byId('previousReading').value===''||byId('billingMonth').value===''){error.textContent='Enter both meter readings and select the billing month.';return;}
  const configuredLoad=tariff.sanctionedLoadKw;
  const load=byId('sanctionedLoad').value===''?configuredLoad:Number(byId('sanctionedLoad').value);
  if(tariff.fixedCharge==null&&(load==null||load<=0)){error.textContent='Enter a sanctioned load or configure the load / fixed charge in Tariff Settings.';return;}
  let bill;
  try{bill=calculateBill({previous:byId('previousReading').value,present:byId('presentReading').value,load,tariff,month:byId('billingMonth').value});}catch(e){error.textContent=e.message;return;}
  const id=editingHistoryId||`bill-${crypto.randomUUID()}`;
  const item={id,month:byId('billingMonth').value,previous:Number(byId('previousReading').value),present:Number(byId('presentReading').value),load:Number(load||0),category:tariff.category,discom:tariff.discom,bill,tariff:JSON.parse(JSON.stringify(tariff)),createdAt:dateStamp()};
  if(editingHistoryId)history=history.map(row=>row.id===id?item:row);else history=[item,...history];
  saveHistory(history); editingHistoryId=null; showResult(item);
}

document.querySelectorAll('.nav-item').forEach(button=>button.addEventListener('click',()=>setPage(button.dataset.page)));
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>setPage(button.dataset.go)));
byId('mobileMenu').addEventListener('click',()=>byId('sidebar').classList.toggle('open'));
byId('billForm').addEventListener('submit',submitBill);
byId('previousReading').addEventListener('input',updateUnits); byId('presentReading').addEventListener('input',updateUnits);
byId('categorySelect').addEventListener('change',updateTariffHint); byId('discomSelect').addEventListener('change',updateTariffHint); byId('billingMonth').addEventListener('change',updateTariffHint);
byId('previousReading').addEventListener('focus',populatePrevIfAvailable);
byId('clearForm').addEventListener('click',()=>{editingHistoryId=null;byId('billForm').reset();byId('billingMonth').value=new Date().toISOString().slice(0,7);byId('formError').textContent='';updateUnits();updateTariffHint();});
byId('historySearch').addEventListener('input',event=>renderHistory(event.target.value));
byId('addTariff').addEventListener('click',()=>openTariffDialog()); byId('addSlab').addEventListener('click',()=>addSlabRow()); byId('tariffForm').addEventListener('submit',saveTariffFromForm);
byId('closeDialog').addEventListener('click',()=>byId('tariffDialog').close()); byId('cancelDialog').addEventListener('click',()=>byId('tariffDialog').close());
byId('todayDate').textContent=new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
byId('billingMonth').value=new Date().toISOString().slice(0,7); byId('discomSelect').value='APEPDCL'; refreshCategorySelect('Domestic · LT'); renderDashboard(); updateTariffHint();

// APERC FY 2026–27 domestic slab boundary verification cases.
export const verificationCases = [0,30,50,75,100,150,200,300,500].map(units=>({units,energy:calculateBill({previous:0,present:units,load:1,tariff:OFFICIAL_DOMESTIC}).energy}));
