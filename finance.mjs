// Financial calculations use integer euro cents, whole km, and ISO calendar dates.
// Market values and forward costs are user estimates, never fetched valuations.
const fail = message => { throw new Error(message); };
const amount = (x, min=0) => Number.isSafeInteger(x) && x>=min && x<=1000000000;
const mileage = x => Number.isSafeInteger(x) && x>=0 && x<=10000000;
const iso = x => typeof x==='string' && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10)===x;

export function validateFinance(p) {
  if (!p || typeof p!=='object' || Array.isArray(p)) fail('Invalid financial profile');
  if (!iso(p.purchaseDate) || !iso(p.valuationDate) || p.valuationDate<p.purchaseDate)
    fail('Valuation date must be on or after purchase date');
  if (!mileage(p.purchaseKm) || !mileage(p.valuationKm) || p.valuationKm<p.purchaseKm)
    fail('Valuation mileage must be at least purchase mileage');
  if (!amount(p.purchaseCents,1) || !amount(p.valueCents)) fail('Enter valid purchase price and estimated value');
  return p;
}

export function ownership(state,id,today) {
  if (!iso(today)) fail('Invalid report date');
  const v=state.vehicles.find(x=>x.id===id);
  if (!v) fail('Unknown vehicle');
  if (v.finance==null) return null;
  const p=validateFinance(v.finance);
  if (p.valuationDate>today) return {unavailable:'Valuation is dated in the future. Correct the profile.'};
  const inWindow=r=>r.vehicleId===id && r.date>=p.purchaseDate && r.date<=p.valuationDate;
  const expenses=state.expenses.filter(inWindow), fuel=state.fuel.filter(inWindow);
  const sum=records=>records.reduce((a,r)=>a+r.cents,0);
  const fuelCents=sum(fuel), expenseCents=sum(expenses);
  const maintenanceCents=sum(expenses.filter(e=>e.category==='Maintenance'));
  const repairCents=sum(expenses.filter(e=>e.category==='Repair'));
  const financeCents=sum(expenses.filter(e=>e.category==='Finance interest & fees'));
  const recordedCents=fuelCents+expenseCents;
  const depreciationCents=p.purchaseCents-p.valueCents; // Appreciation is negative depreciation.
  const ownershipCents=recordedCents+depreciationCents;
  const days=(Date.parse(p.valuationDate)-Date.parse(p.purchaseDate))/86400000;
  const distance=p.valuationKm-p.purchaseKm;
  const mileageConflict=[...fuel.map(f=>f.odometer),...expenses.filter(e=>e.serviceKm!=null).map(e=>e.serviceKm)]
    .some(k=>k<p.purchaseKm||k>p.valuationKm);
  // Very short periods produce misleading annualizations; no extrapolation below 30 elapsed days.
  const annualCents=days>=30?Math.round(ownershipCents*365.25/days):null;
  return {purchaseDate:p.purchaseDate,valuationDate:p.valuationDate,purchaseKm:p.purchaseKm,valuationKm:p.valuationKm,
    purchaseCents:p.purchaseCents,valueCents:p.valueCents,recordedCents,fuelCents,expenseCents,maintenanceCents,repairCents,financeCents,
    depreciationCents,ownershipCents,distance,days,entries:expenses.length+fuel.length,mileageConflict,
    centsPerKm:distance>0&&!mileageConflict?ownershipCents/distance:null,
    monthlyCents:annualCents===null?null:Math.round(ownershipCents*365.25/12/days),annualCents,
    repairToPurchase:repairCents/p.purchaseCents*100,
    serviceShare:recordedCents>0?(maintenanceCents+repairCents)/recordedCents*100:null,
    valuationAgeDays:(Date.parse(today)-Date.parse(p.valuationDate))/86400000};
}

/** Undiscounted forward economic cost. Past purchase and past repair costs are sunk. */
export function compareScenario(p) {
  if (!p||typeof p!=='object'||!Number.isInteger(p.months)||p.months<1||p.months>120)
    fail('Choose a horizon of 1–120 months');
  const keys=['saleNow','keepEnd','keepMonthly','keepOneOff','replacementPrice','replacementEnd','replacementMonthly','replacementOneOff'];
  for (const k of keys) if (!amount(p[k],k==='replacementPrice'?1:0)) fail('Enter a valid nonnegative amount for every scenario input');
  const keepOperating=p.keepMonthly*p.months+p.keepOneOff;
  const replaceOperating=p.replacementMonthly*p.months+p.replacementOneOff;
  const keepValueLoss=p.saleNow-p.keepEnd;
  const replaceValueLoss=p.replacementPrice-p.replacementEnd;
  const keepCents=keepValueLoss+keepOperating;
  const replaceCents=replaceValueLoss+replaceOperating;
  return {months:p.months,keepCents,replaceCents,keepOperating,replaceOperating,keepValueLoss,replaceValueLoss,
    // Sale proceeds are counted here for financing/cash planning, NOT subtracted again from economic costs.
    upfrontNetCents:p.replacementPrice-p.saleNow,
    differenceCents:replaceCents-keepCents,lower:keepCents===replaceCents?'equal':keepCents<replaceCents?'keep':'replace'};
}
