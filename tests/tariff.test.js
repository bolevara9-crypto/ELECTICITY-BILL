import test from 'node:test';
import assert from 'node:assert/strict';
import { REFERENCE_DOMESTIC, officialDomesticTariff, calculateBill, reconcileBillComponents, tariffForMonth, validateSlabs } from '../src/tariff.js';

const cases = [
  [0, 0], [30, 57], [50, 117], [75, 192], [100, 304.5],
  [150, 567], [200, 867], [300, 1467], [500, 3523.25]
];

test('APERC domestic telescopic slab examples', () => {
  for (const [units, expectedEnergy] of cases) {
    const bill = calculateBill({ previous: 0, present: units, load: 1, tariff: REFERENCE_DOMESTIC });
    assert.equal(bill.units, units);
    assert.equal(bill.energy, expectedEnergy, `${units} units`);
    assert.equal(bill.fixed, 10);
    assert.equal(bill.total, expectedEnergy + 10);
  }
});

test('slab boundary allocation charges every unit once', () => {
  for (const [units, expectedPerSlab] of [[30,[30]],[31,[30,1]],[75,[30,45]],[76,[30,45,1]],[125,[30,45,50]],[126,[30,45,50,1]],[225,[30,45,50,100]],[226,[30,45,50,100,1]],[400,[30,45,50,100,175]],[401,[30,45,50,100,175,1]]]) {
    const bill = calculateBill({ previous: 0, present: units, load: 1, tariff: REFERENCE_DOMESTIC });
    assert.deepEqual(bill.slabBreakdown.map(row => row.units), expectedPerSlab, `${units} units`);
    assert.equal(bill.slabBreakdown.reduce((sum,row) => sum + row.units, 0), units);
  }
});

test('rejects negative consumption and broken slab schedules', () => {
  assert.throws(() => calculateBill({ previous: 10, present: 9, load: 1, tariff: REFERENCE_DOMESTIC }), /Present reading/);
  assert.match(validateSlabs([{start:1,end:10,rate:1},{start:12,end:null,rate:2}]), /continuous/);
});

test('fixed charge rounds a fractional sanctioned kW upward', () => {
  const bill = calculateBill({ previous: 0, present: 0, load: 1.2, tariff: REFERENCE_DOMESTIC });
  assert.equal(bill.fixed, 20);
  assert.equal(bill.energy, 0);
});

test('reference tariff calculation for 148 units is ₹555 energy plus fixed and customer charges', () => {
  const bill = calculateBill({ previous: 27119, present: 27267, load: 2, tariff: REFERENCE_DOMESTIC });
  assert.equal(bill.units, 148);
  assert.equal(bill.energy, 555);
  assert.equal(bill.fixed, 20);
  assert.equal(bill.total, 575);
});

test('APEPDCL actual bill matches its full-cost tariff, bill components and subsidy', () => {
  const bill=calculateBill({previous:27119,present:27267,load:2,month:'2026-12',tariff:officialDomesticTariff('APEPDCL')});
  assert.equal(bill.units,148);
  assert.equal(bill.energy,739.5);
  assert.equal(bill.fixed,20);
  assert.equal(bill.customer,50);
  assert.equal(bill.duty,8.88);
  assert.equal(bill.fppca,97.65);
  assert.equal(bill.other,0);
  assert.equal(bill.subsidy,184.5);
  assert.equal(bill.adjustments,0.47);
  assert.equal(bill.total,732);
});

test('customer charge and subsidy bands honor all domestic boundaries', () => {
  const tariff=officialDomesticTariff('APEPDCL');
  for(const [units,customer,subsidy] of [[0,25,0],[30,25,74.4],[31,30,76.48],[75,30,168],[76,45,168.33],[125,45,184.5],[126,50,184.5],[225,50,184.5],[226,55,184.5],[400,55,184.5],[401,55,184.5]]) {
    const bill=calculateBill({previous:0,present:units,load:2,tariff});
    assert.equal(bill.customer,customer,`${units} units customer band`);
    assert.equal(bill.subsidy,subsidy,`${units} units subsidy band`);
  }
});

test('December FPPCA and adjustment override do not leak into January', () => {
  const tariff=officialDomesticTariff('APEPDCL');
  assert.equal(tariffForMonth([tariff],'2026-12','Domestic · LT','APEPDCL').monthlyOverrides['2026-12'].fppcaFixed,97.65);
  const january=calculateBill({previous:0,present:148,load:2,month:'2027-01',tariff});
  assert.equal(january.fppca,null);
  assert.equal(january.adjustments,null);
});

test('actual bill component reconciliation has no unexplained amount', () => {
  const check = reconcileBillComponents({
    energy: 739.5, fixed: 20, customer: 50, fppca: 97.65,
    duty: 8.88, other: 0, subsidy: 184.5, adjustments: 0.47
  }, 732);
  assert.equal(check.knownTotal, 732);
  assert.equal(check.unexplained, 0);
});

test('configured components are added once and subsidy is deducted once', () => {
  const configured = {
    ...REFERENCE_DOMESTIC,
    fixedCharge: 20,
    customerCharge: 50,
    fppcaFixed: 97.65,
    dutyFixed: 0,
    subsidy: 184.5
  };
  const bill = calculateBill({ previous: 0, present: 148, load: null, tariff: configured });
  assert.equal(bill.energy, 555);
  assert.equal(bill.fixed, 20);
  assert.equal(bill.customer, 50);
  assert.equal(bill.fppca, 97.65);
  assert.equal(bill.duty, 0);
  assert.equal(bill.other, null);
  assert.equal(bill.subsidy, 184.5);
  assert.equal(bill.total, 538.15);
});
