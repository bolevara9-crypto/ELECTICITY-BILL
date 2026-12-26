export const APERC_SOURCE = 'https://www.apcpdcl.in/pdf/RST-Order-for-FY-2026-27.pdf';
const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
export const REFERENCE_DOMESTIC = {
  id: 'aperc-domestic-reference-2026-27', discom: 'APSPDCL', category: 'Domestic · LT',
  effectiveFrom: '2026-04-01', effectiveTo: '2027-03-31', fixedPerKw: 10, fixedRateThresholdKw: 75, fixedPerKwAboveThreshold: 75,
  customerCharge: 0, dutyPercent: null, dutyPerUnit: null, dutyFixed: null, fppcaPerUnit: null, fppcaFixed: null, otherPerUnit: null, otherFixed: null,
  subsidy: 0, subsidyPerUnit: 0, source: APERC_SOURCE, rounding: 'paise', official: true,
  slabs: [
    { start: 1, end: 30, rate: 1.9 }, { start: 31, end: 75, rate: 3 },
    { start: 76, end: 125, rate: 4.5 }, { start: 126, end: 225, rate: 6 },
    { start: 226, end: 400, rate: 8.75 }, { start: 401, end: null, rate: 9.75 }
  ]
};
const DOMESTIC_CUSTOMER_SLABS = [
  { start: 0, end: 30, charge: 25 }, { start: 31, end: 75, charge: 30 },
  { start: 76, end: 125, charge: 45 }, { start: 126, end: 225, charge: 50 },
  { start: 226, end: 400, charge: 55 }, { start: 401, end: null, charge: 55 }
];
const FCRTS = {
  APSPDCL: [2.19, 3.27, 4.58, 6, 8.75, 9.75],
  APCPDCL: [4.85, 5.16, 5.49, 6, 8.75, 9.75],
  APEPDCL: [4.38, 5.08, 4.83, 6, 8.75, 9.75]
};
const DOMESTIC_BOUNDS = [[1,30],[31,75],[76,125],[126,225],[226,400],[401,null]];
export function officialDomesticTariff(discom) {
  const rates = FCRTS[discom] || FCRTS.APSPDCL;
  const slabs = rates.map((rate,index)=>({ start:DOMESTIC_BOUNDS[index][0], end:DOMESTIC_BOUNDS[index][1], rate }));
  const subsidySlabs = slabs.map((slab,index)=>({ ...slab, rate:round(slab.rate - REFERENCE_DOMESTIC.slabs[index].rate) }));
  return {
    ...REFERENCE_DOMESTIC, id:`aperc-domestic-${discom.toLowerCase()}-2026-27`, discom,
    slabs, customerSlabs:DOMESTIC_CUSTOMER_SLABS, subsidySlabs, dutyPerUnit:0.06,
    sanctionedLoadKw:discom==='APEPDCL'?2:null,
    monthlyOverrides: discom === 'APEPDCL' ? {
      '2026-12': { fppcaFixed:97.65, otherFixed:0, adjustmentFixed:0.47, source:'APEPDCL bill dated 11 December 2026' }
    } : {},
    source:`${APERC_SOURCE} (reference schedule, full-cost schedule and terms)`
  };
}
export const OFFICIAL_DOMESTIC = officialDomesticTariff('APSPDCL');
export const fmtMoney = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0));
export function tariffForMonth(tariffs, month, category, discom) {
  if (!month || !category) return null;
  const day = `${month}-01`;
  return tariffs.filter(t => t.category === category && t.discom === discom && t.effectiveFrom <= day && (!t.effectiveTo || t.effectiveTo >= day))
    .sort((a,b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] || null;
}
export function validateSlabs(slabs) {
  if (!Array.isArray(slabs) || !slabs.length) return 'Add at least one energy slab.';
  const sorted = [...slabs].sort((a,b) => Number(a.start) - Number(b.start));
  if (Number(sorted[0].start) !== 1) return 'The first slab must start at unit 1.';
  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    if (!Number.isFinite(Number(current.rate)) || Number(current.rate) < 0) return 'Slab rates must be valid non-negative amounts.';
    if (!Number.isInteger(Number(current.start)) || Number(current.start) < 1) return 'Slab boundaries must be positive whole units.';
    if (current.end !== null && current.end !== '' && (!Number.isInteger(Number(current.end)) || Number(current.end) < Number(current.start))) return 'Each slab end must be a whole unit at or after its start.';
    if (i < sorted.length - 1 && Number(current.end) + 1 !== Number(sorted[i+1].start)) return 'Slabs must be continuous and cannot overlap.';
    if (i === sorted.length - 1 && current.end !== null && current.end !== '' && Number(current.end) < 1) return 'The final slab must have a valid end.';
  }
  if (sorted.at(-1).end !== null && sorted.at(-1).end !== '') return 'The final slab must be open-ended.';
  return null;
}
export function reconcileBillComponents(components, actualTotal) {
  const additions = ['energy', 'fixed', 'customer', 'fppca', 'duty', 'other', 'adjustments'];
  const knownCharges = additions.reduce((sum, key) => sum + (components[key] == null ? 0 : Number(components[key])), 0);
  const knownSubsidy = components.subsidy == null ? 0 : Number(components.subsidy);
  const knownTotal = round(knownCharges - knownSubsidy);
  return { knownTotal, actualTotal: round(Number(actualTotal)), unexplained: round(Number(actualTotal) - knownTotal) };
}
export function calculateBill({ previous, present, load, tariff, month }) {
  const prev = Number(previous), curr = Number(present), kw = Number(load);
  if (!Number.isFinite(prev) || prev < 0 || !Number.isFinite(curr) || curr < prev) throw new Error('Present reading must be equal to or greater than previous reading.');
  if (tariff.fixedCharge == null && (!Number.isFinite(kw) || kw <= 0)) throw new Error('Configure a fixed charge per bill or enter the sanctioned load.');
  const units = curr - prev;
  const slabError = validateSlabs(tariff.slabs);
  if (slabError) throw new Error(slabError);
  let energy = 0;
  const slabBreakdown = [...tariff.slabs].sort((a,b) => a.start-b.start).map(slab => {
    const start = Number(slab.start), end = slab.end === null || slab.end === '' ? Infinity : Number(slab.end);
    const consumed = Math.max(0, Math.min(units, end) - start + 1);
    const charge = consumed * Number(slab.rate);
    energy += charge;
    return { start, end: Number.isFinite(end) ? end : null, rate: Number(slab.rate), units: consumed, charge };
  }).filter(row => row.units > 0);
  const baseLoad = Math.min(kw, Number(tariff.fixedRateThresholdKw || Infinity));
  const excessLoad = Math.max(0, kw - baseLoad);
  const fixed = tariff.fixedCharge == null ?
    Math.ceil(baseLoad) * Number(tariff.fixedPerKw || 0) + Math.ceil(excessLoad) * Number(tariff.fixedPerKwAboveThreshold || 0) :
    Number(tariff.fixedCharge);
  const customerSlab = tariff.customerSlabs?.find(slab=>units >= Number(slab.start) && (slab.end == null || units <= Number(slab.end)));
  const customer = customerSlab ? Number(customerSlab.charge) : Number(tariff.customerCharge || 0);
  const monthOverride = month ? tariff.monthlyOverrides?.[month] : null;
  const fppca = sumConfiguredCharge(units, tariff.fppcaPerUnit, monthOverride?.fppcaFixed ?? tariff.fppcaFixed);
  const other = sumConfiguredCharge(units, tariff.otherPerUnit, monthOverride?.otherFixed ?? tariff.otherFixed);
  const adjustments = sumConfiguredCharge(units, tariff.adjustmentPerUnit, monthOverride?.adjustmentFixed ?? tariff.adjustmentFixed);
  const dutyPerUnit = tariff.dutyPerUnit == null ? null : units * Number(tariff.dutyPerUnit);
  const dutyByRate = tariff.dutyPercent == null ? null :
    (energy + fixed + customer + (fppca || 0) + (other || 0) + (adjustments || 0)) * Number(tariff.dutyPercent) / 100;
  const duty = dutyByRate == null && tariff.dutyFixed == null && dutyPerUnit == null ? null : (dutyByRate || 0) + Number(tariff.dutyFixed || 0) + (dutyPerUnit || 0);
  const subsidySlabBreakdown = tariff.subsidySlabs?.length ? calculateSlabCharges(units, tariff.subsidySlabs) : null;
  const subsidy = Number(tariff.subsidy || 0) + units * Number(tariff.subsidyPerUnit || 0) + (subsidySlabBreakdown?.total || 0);
  const components = {
    energy: round(energy), fixed: round(fixed), customer: round(customer),
    fppca: fppca == null ? null : round(fppca),
    duty: duty == null ? null : round(duty),
    other: other == null ? null : round(other),
    subsidy: round(subsidy),
    adjustments: adjustments == null ? null : round(adjustments)
  };
  const subtotal = components.energy + components.fixed + components.customer +
    (components.fppca || 0) + (components.duty || 0) + (components.other || 0) +
    (components.adjustments || 0) - components.subsidy;
  const total = applyRounding(subtotal, tariff.rounding || 'paise');
  return { units, ...components, total, slabBreakdown, subsidySlabBreakdown };
}
function calculateSlabCharges(units, slabs) {
  let total=0;
  const details=slabs.map(slab=>{
    const end=slab.end==null?Infinity:Number(slab.end);
    const count=Math.max(0,Math.min(units,end)-Number(slab.start)+1);
    const charge=count*Number(slab.rate); total+=charge;
    return {start:Number(slab.start),end:Number.isFinite(end)?end:null,units:count,rate:Number(slab.rate),charge};
  }).filter(row=>row.units>0);
  return {total:round(total),details};
}
function sumConfiguredCharge(units, perUnit, fixed) {
  if (perUnit == null && fixed == null) return null;
  return units * Number(perUnit || 0) + Number(fixed || 0);
}
function applyRounding(value, mode) {
  if (mode === 'rupee-nearest') return Math.round(value);
  if (mode === 'rupee-ceil') return Math.ceil(value);
  if (mode === 'rupee-floor') return Math.floor(value);
  return round(value);
}
