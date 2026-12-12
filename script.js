"use strict";

const STORAGE_KEYS = {
  tariffs: "apSmartTariffs",
  records: "apSmartBillingRecords",
  theme: "apSmartTheme",
  language: "apSmartLanguage"
};

const defaultTariffs = {
  Domestic: [
    { limit: 30, rate: 1.90, label: "0–30 kWh" },
    { limit: 75, rate: 3.00, label: "31–75 kWh" },
    { limit: 125, rate: 4.50, label: "76–125 kWh" },
    { limit: 225, rate: 6.00, label: "126–225 kWh" },
    { limit: 400, rate: 8.75, label: "226–400 kWh" },
    { limit: Infinity, rate: 9.75, label: "Above 400 kWh" }
  ],
  Commercial: [
    { limit: 50, rate: 5.40, label: "0–50 kWh" },
    { limit: 100, rate: 7.65, label: "51–100 kWh" },
    { limit: 300, rate: 9.05, label: "101–300 kWh" },
    { limit: 500, rate: 9.60, label: "301–500 kWh" },
    { limit: Infinity, rate: 9.95, label: "Above 500 kWh" }
  ],
  fixedCharge: 10,
  commercialFixedCharge: 75,
  domesticCustomerCharges: [25,30,45,50,55,55],
  meterRent: 20,
  dutyRate: 5,
  fppcaRate: 0.15,
  otherCharge: 0
};

let tariffs = loadTariffs();
let currentBill = null;
let currentLanguage = localStorage.getItem(STORAGE_KEYS.language) || "en";
let charts = {};

const translations = {
  en: {
    home:"Home",calculator:"Calculator",analytics:"Analytics",settings:"Tariff settings",about:"About",
    systemStatus:"System status",ready:"Ready",welcome:"Welcome to",dashboard:"Smart Energy Dashboard",
    estimator:"Energy intelligence",heroTitle:"AP Smart Electricity Calculator",heroSubtitle:"Estimate your Andhra Pradesh electricity bill with configurable tariff values and smart insights.",
    browserOnly:"100% browser-based",private:"Your data stays local",consumerDetails:"Consumer Details",enterDetails:"Enter meter and connection information",
    reset:"Reset",consumerName:"Consumer Name",serviceNumber:"Service Connection Number",optional:"(optional)",category:"Electricity Category",billingMonth:"Billing Month",
    previousReading:"Previous Meter Reading",presentReading:"Present Meter Reading",sanctionedLoad:"Sanctioned Load (kW)",meterMultiplier:"Meter Multiplier",
    calculate:"Calculate Bill",smartAssistant:"Smart Assistant",rulesBased:"Rule-based estimates",assistantEmptyTitle:"Ready to analyze",
    assistantEmptyText:"Calculate a bill to receive consumption insights and practical saving tips.",emptyTitle:"Your bill summary will appear here",
    emptyText:"Complete the meter details and calculate to view an estimated bill breakdown.",estimateNotice:"Estimated calculation—not an official DISCOM bill",
    billOverview:"Bill overview",estimatedBillSummary:"Estimated Bill Summary",estimateBadge:"ESTIMATE",unitsConsumed:"Units consumed",units:"kWh",
    energyCharges:"Energy charges",exclusive:"Before adjustments",fixedCharges:"Fixed charges",monthly:"Monthly",additionalCharges:"Additional charges",
    fppcaOthers:"FPPCA & others",electricityDuty:"Electricity duty",configurable:"Configurable",averageCost:"Per-unit average",perUnit:"Per kWh",
    slabBreakdown:"Slab-wise Breakdown",slab:"Slab",rate:"Rate",amount:"Amount",totalPayable:"Total payable amount",print:"Print",copy:"Copy",
    smartAnalytics:"Smart analytics",usageOverview:"Usage Overview",saveRecord:"Save billing record",consumptionTrend:"Monthly Consumption",
    sampleData:"Sample data for demonstration",slabDistribution:"Slab Distribution",estimatedUnits:"Estimated units",billComparison:"Bill Comparison",
    averageMonthly:"Average monthly usage",estimatedDaily:"Estimated daily usage",savingPotential:"Saving potential",configuration:"Configuration",
    tariffSettings:"Editable Tariff Settings",resetDefaults:"Reset defaults",tariffNoticeTitle:"Verify tariff values before use.",
    tariffNotice:"This frontend uses user-configurable demo values and does not claim to reproduce an official APERC tariff or DISCOM bill.",
    domesticSlabs:"Domestic slabs",commercialSlabs:"Commercial slabs",otherAdjustments:"Other adjustments",fixedCharge:"Fixed charge (₹)",
    dutyRate:"Electricity duty (%)",fppca:"FPPCA (₹/kWh)",otherCharge:"Other charge (₹)",saveTariff:"Save tariff settings",
    footerNote:"Educational frontend estimate. Not an official DISCOM or government bill.",calculating:"Calculating your bill"
  },
  te: {
    home:"హోమ్",calculator:"కాలిక్యులేటర్",analytics:"అనలిటిక్స్",settings:"టారిఫ్ సెట్టింగ్‌లు",about:"గురించి",
    systemStatus:"సిస్టమ్ స్థితి",ready:"రెడీ",welcome:"స్వాగతం",dashboard:"స్మార్ట్ ఎనర్జీ డాష్బోర్డ్",
    estimator:"ఎనర్జీ ఇంటెలిజెన్స్",heroTitle:"ఏపీ స్మార్ట్ విద్యుత్ కాలిక్యులేటర్",heroSubtitle:"అనుకూల టారిఫ్ విలువలతో మీ అంచనా విద్యుత్ బిల్లును చూడండి.",
    browserOnly:"100% బ్రౌజర్‌లో",private:"మీ డేటా స్థానికంగా ఉంటుంది",consumerDetails:"గ్రాహక వివరాలు",enterDetails:"మీటర్ మరియు కనెక్షన్ సమాచారం ఇవ్వండి",
    reset:"రీసెట్",consumerName:"గ్రాహక పేరు",serviceNumber:"సర్వీస్ కనెక్షన్ నంబర్",optional:"(ఐచ్ఛికం)",category:"విద్యుత్ వర్గం",billingMonth:"బిల్లింగ్ నెల",
    previousReading:"మునుపటి మీటర్ రీడింగ్",presentReading:"ప్రస్తుత మీటర్ రీడింగ్",sanctionedLoad:"సాంక్షన్ లోడ్ (kW)",meterMultiplier:"మీటర్ గుణకం",
    calculate:"బిల్ లెక్కించు",smartAssistant:"స్మార్ట్ అసిస్టెంట్",rulesBased:"నియమాల ఆధారిత అంచనా",assistantEmptyTitle:"పరిశీలనకు సిద్ధం",
    assistantEmptyText:"వినియోగ వివరాలు మరియు విద్యుత్ ఆదా చిట్కాలు పొందడానికి బిల్లు లెక్కించండి.",emptyTitle:"మీ బిల్ సారాంశం ఇక్కడ కనిపిస్తుంది",
    emptyText:"మీటర్ వివరాలను పూర్తి చేసి అంచనా బిల్ బ్రేక్‌డౌన్ చూడండి.",estimateNotice:"అంచనా మాత్రమే—అధికారిక డిస్కామ్ బిల్లు కాదు",
    billOverview:"బిల్ అవలోకనం",estimatedBillSummary:"అంచనా బిల్ సారాంశం",estimateBadge:"అంచనా",unitsConsumed:"వినియోగమైన యూనిట్లు",units:"kWh",
    energyCharges:"ఎనర్జీ ఛార్జీలు",exclusive:"అనుకూలతలకు ముందు",fixedCharges:"స్థిర ఛార్జీలు",monthly:"నెలవారీ",additionalCharges:"అదనపు ఛార్జీలు",
    fppcaOthers:"FPPCA & ఇతరాలు",electricityDuty:"విద్యుత్ డ్యూటీ",configurable:"అనుకూలితం",averageCost:"ఒక్కో యూనిట్ ఖర్చు",perUnit:"ప్రతి kWh",
    slabBreakdown:"స్లాబ్ వారీ వివరాలు",slab:"స్లాబ్",rate:"రేటు",amount:"మొత్తం",totalPayable:"చెల్లించాల్సిన మొత్తం",print:"ప్రింట్",copy:"కాపీ",
    smartAnalytics:"స్మార్ట్ అనలిటిక్స్",usageOverview:"వినియోగ అవలోకనం",saveRecord:"బిల్లింగ్ రికార్డు సేవ్ చేయి",consumptionTrend:"నెలవారీ వినియోగం",
    sampleData:"ఉదాహరణ నమూనా డేటా",slabDistribution:"స్లాబ్ పంపిణీ",estimatedUnits:"అంచనా యూనిట్లు",billComparison:"బిల్ పోలిక",
    averageMonthly:"సగటు నెలవారీ వినియోగం",estimatedDaily:"అంచనా రోజువారీ వినియోగం",savingPotential:"ఆదా అవకాశం",configuration:"కాన్ఫిగరేషన్",
    tariffSettings:"టారిఫ్ సెట్టింగ్‌లు",resetDefaults:"డిఫాల్ట్‌లకు రీసెట్",tariffNoticeTitle:"టారిఫ్ విలువలను ఉపయోగించే ముందు ధృవీకరించండి.",
    tariffNotice:"ఈ ఫ్రంటెండ్ వినియోగదారు-అనుకూల నమూనా విలువలను ఉపయోగిస్తుంది. ఇది అధికారిక APERC లేదా DISCOM బిల్లు కాదు.",
    domesticSlabs:"గృహ స్లాబ్‌లు",commercialSlabs:"వాణిజ్య స్లాబ్‌లు",otherAdjustments:"ఇతర సర్దుబాట్లు",fixedCharge:"స్థిర ఛార్జ్ (₹)",
    dutyRate:"విద్యుత్ డ్యూటీ (%)",fppca:"FPPCA (₹/kWh)",otherCharge:"ఇతర ఛార్జ్ (₹)",saveTariff:"టారిఫ్ సెట్టింగ్‌లు సేవ్ చేయి",
    footerNote:"విద్యా ఫ్రంటెండ్ అంచనా. అధికారిక DISCOM లేదా ప్రభుత్వ బిల్లు కాదు.",calculating:"మీ బిల్లు లెక్కిస్తోంది"
  }
};

function deepCopy(value) {
  if (Array.isArray(value)) return value.map(deepCopy);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, val]) => [key, deepCopy(val)]));
  }
  return value;
}
function loadTariffs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tariffs);
    if (!raw) return deepCopy(defaultTariffs);
    const parsed = JSON.parse(raw);
    const usingOldDomestic = parsed.Domestic?.[0]?.limit === 50 && parsed.Domestic?.[0]?.rate === 1.95;
    const usingOldCommercial = parsed.Commercial?.[0]?.limit === 100 && parsed.Commercial?.[0]?.rate === 7;
    if (usingOldDomestic) parsed.Domestic = deepCopy(defaultTariffs.Domestic);
    if (usingOldCommercial) parsed.Commercial = deepCopy(defaultTariffs.Commercial);
    if (parsed.fixedCharge === 75) parsed.fixedCharge = 10;
    if (!("commercialFixedCharge" in parsed)) parsed.commercialFixedCharge = 75;
    if (!("meterRent" in parsed)) parsed.meterRent = 20;
    if (!("domesticCustomerCharges" in parsed)) parsed.domesticCustomerCharges = [25,30,45,50,55,55];
    if (parsed.dutyRate === 6) parsed.dutyRate = 5;
    if (parsed.fppcaRate === 0.35) parsed.fppcaRate = 0.15;
    parsed.Domestic.forEach(s => { if (s.limit === "Infinity") s.limit = Infinity; });
    parsed.Commercial.forEach(s => { if (s.limit === "Infinity") s.limit = Infinity; });
    return parsed;
  } catch (_) { return deepCopy(defaultTariffs); }
}

function serializeTariffs(t) {
  const copy = JSON.parse(JSON.stringify(t, (key, val) => val === Infinity ? "Infinity" : val));
  return copy;
}

function formatCurrency(value) {
  return "₹" + Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatMonth(value) {
  if (!value) return "—";
  const [year, month] = value.split("-");
  return new Date(Number(year), Number(month) - 1).toLocaleDateString(currentLanguage === "te" ? "te-IN" : "en-IN", { month:"short", year:"numeric" });
}

function toast(title, icon = "success") {
  if (window.Swal) Swal.fire({ title, icon, toast:true, position:"top-end", showConfirmButton:false, timer:2200, timerProgressBar:true });
}

function validateForm() {
  document.querySelectorAll(".field-group").forEach(g => {
    g.classList.remove("invalid");
    const errorText = g.querySelector(".error-text");
    if (errorText) errorText.textContent = "";
  });
  let valid = true;
  const required = [
    ["consumerName","Please enter consumer name"],
    ["billingMonth","Please select billing month"],
    ["previousReading","Please enter previous reading"],
    ["presentReading","Please enter present reading"],
    ["sanctionedLoad","Please enter sanctioned load"],
    ["meterMultiplier","Please enter meter multiplier"]
  ];
  required.forEach(([id, message]) => {
    const el = document.getElementById(id);
    const group = el.closest(".field-group");
    if (!String(el.value).trim()) {
      valid = false; group.classList.add("invalid"); group.querySelector(".error-text").textContent = message;
    }
  });
  const previous = Number(document.getElementById("previousReading").value);
  const present = Number(document.getElementById("presentReading").value);
  const multiplier = Number(document.getElementById("meterMultiplier").value);
  const load = Number(document.getElementById("sanctionedLoad").value);
  if (String(document.getElementById("previousReading").value) && String(document.getElementById("presentReading").value) && present < previous) {
    valid=false; const g=document.getElementById("presentReading").closest(".field-group"); g.classList.add("invalid"); g.querySelector(".error-text").textContent="Present reading cannot be lower";
  }
  if (multiplier <= 0) {
    valid=false; const g=document.getElementById("meterMultiplier").closest(".field-group"); g.classList.add("invalid"); g.querySelector(".error-text").textContent="Multiplier must be greater than zero";
  }
  if (load < 0) {
    valid=false; const g=document.getElementById("sanctionedLoad").closest(".field-group"); g.classList.add("invalid"); g.querySelector(".error-text").textContent="Load cannot be negative";
  }
  return valid;
}

function calculateSlabs(units, category) {
  let remaining = units;
  let previousLimit = 0;
  let energy = 0;
  const rows = [];
  let appliedSlabIndex = 0;
  for (const slab of tariffs[category]) {
    const slabIndex = tariffs[category].indexOf(slab);
    const width = slab.limit === Infinity ? remaining : slab.limit - previousLimit;
    const used = Math.max(0, Math.min(remaining, width));
    if (used > 0) {
      appliedSlabIndex = slabIndex;
      const amount = used * Number(slab.rate);
      rows.push({ label: slab.label, units: used, rate: Number(slab.rate), amount });
      energy += amount;
      remaining -= used;
    }
    previousLimit = slab.limit === Infinity ? previousLimit : slab.limit;
    if (remaining <= 0.000001) break;
  }
  return { rows, energy, appliedSlabIndex };
}

function calculateBill() {
  if (!validateForm()) {
    toast(currentLanguage === "te" ? "దయచేసి తప్పులు సరిదిద్దండి" : "Please correct highlighted fields", "error");
    return;
  }
  document.getElementById("loaderOverlay").classList.add("active");
  setTimeout(() => {
    const previous = Number(document.getElementById("previousReading").value);
    const present = Number(document.getElementById("presentReading").value);
    const multiplier = Number(document.getElementById("meterMultiplier").value);
    const units = Math.round((present - previous) * multiplier * 100) / 100;
    const category = document.getElementById("category").value;
    const slabResult = calculateSlabs(units, category);
    const load = Number(document.getElementById("sanctionedLoad").value);
    const fixedRate = category === "Domestic" ? Number(tariffs.fixedCharge) : Number(tariffs.commercialFixedCharge);
    const fixed = category === "Commercial" && load > 75 ? 275 * load : fixedRate * load;
    const fppca = units * Number(tariffs.fppcaRate);
    const meterRent = category === "Domestic" ? Number(tariffs.meterRent) : 0;
    let customerCharge = 0;
    if (category === "Domestic") {
      const charges = tariffs.domesticCustomerCharges || [25,30,45,50,55,55];
      customerCharge = Number(charges[slabResult.appliedSlabIndex] || 0);
    } else {
      customerCharge = load >= 10 ? 200 : 65;
    }
    const duty = (slabResult.energy + fixed) * Number(tariffs.dutyRate) / 100;
    const additional = fppca + meterRent + customerCharge + Number(tariffs.otherCharge);
    const total = slabResult.energy + fixed + additional + duty;
    currentBill = {
      name: document.getElementById("consumerName").value.trim(),
      serviceNumber: document.getElementById("serviceNumber").value.trim(),
      category, month: document.getElementById("billingMonth").value,
      previous, present, load: Number(document.getElementById("sanctionedLoad").value),
      multiplier, units, ...slabResult, fixed, fppca, meterRent, customerCharge, duty, additional, otherCharge:Number(tariffs.otherCharge), total,
      average: units > 0 ? total / units : 0
    };
    renderBill(currentBill);
    document.getElementById("loaderOverlay").classList.remove("active");
  }, 850);
}

function animateNumber(el, endValue, formatter) {
  const duration = 700;
  const start = performance.now();
  function frame(now) {
    const progress = Math.min((now-start)/duration,1);
    const eased = 1-Math.pow(1-progress,3);
    el.textContent = formatter(endValue*eased);
    if(progress<1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function renderBill(bill) {
  document.getElementById("emptyState").classList.add("hidden");
  document.getElementById("billResults").classList.remove("hidden");
  animateNumber(document.getElementById("unitsValue"), bill.units, v => v.toLocaleString("en-IN",{maximumFractionDigits:2}));
  animateNumber(document.getElementById("energyValue"), bill.energy, formatCurrency);
  animateNumber(document.getElementById("fixedValue"), bill.fixed, formatCurrency);
  animateNumber(document.getElementById("additionalValue"), bill.additional, formatCurrency);
  animateNumber(document.getElementById("dutyValue"), bill.duty, formatCurrency);
  animateNumber(document.getElementById("averageValue"), bill.average, formatCurrency);
  animateNumber(document.getElementById("totalValue"), bill.total, formatCurrency);
  document.getElementById("monthValue").textContent = formatMonth(bill.month);
  document.getElementById("categoryValue").textContent = bill.category;
  document.getElementById("billingPeriod").textContent = formatMonth(bill.month);
  const tbody = document.getElementById("slabTableBody");
  tbody.innerHTML = bill.rows.map(row =>
    `<tr><td>${row.label}</td><td>${row.units.toLocaleString("en-IN",{maximumFractionDigits:2})}</td><td>${formatCurrency(row.rate)}</td><td>${formatCurrency(row.amount)}</td></tr>`
  ).join("");
  renderAssistant(bill);
  updateSlabChart(bill);
  updateAnalyticsForBill(bill);
  toast(currentLanguage === "te" ? "అంచనా బిల్లు సిద్ధంగా ఉంది" : "Estimated bill calculated");
  setTimeout(() => document.getElementById("resultsSection").scrollIntoView({behavior:"smooth", block:"start"}),100);
}

function renderAssistant(bill) {
  const te = currentLanguage === "te";
  const high = bill.units > 300;
  const medium = bill.units > 150;
  const estimateText = te
    ? `మీ అంచనా వినియోగం ${bill.units.toFixed(1)} kWh. సగటు ఖర్చు ప్రతి kWhకు ${formatCurrency(bill.average)}.`
    : `Your estimated usage is ${bill.units.toFixed(1)} kWh. The average cost is ${formatCurrency(bill.average)} per kWh.`;
  const usageText = te
    ? (high ? "వినియోగం అధిక స్థాయిలో ఉంది. ఏసీ, జలహీటర్‌లను సమర్థవంతంగా వాడండి." : medium ? "వినియోగం మధ్యస్థ స్థాయిలో ఉంది. చిన్న మార్పులు నెలవారీ ఖర్చును తగ్గిస్తాయి." : "మీ వినియోగం నియంత్రిత స్థాయిలో ఉంది. శక్తి ఆదా అలవాట్లను కొనసాగించండి.")
    : (high ? "Consumption is in a high range. Use AC and water heaters efficiently." : medium ? "Consumption is moderate. Small changes can reduce your monthly cost." : "Consumption is in a controlled range. Maintain efficient usage habits.");
  const daily = bill.units / 30;
  document.getElementById("assistantContent").className = "assistant-content assistant-analysis";
  document.getElementById("assistantContent").innerHTML = `
    <div class="insight-card"><i class="fa-solid fa-chart-simple"></i><div><strong>${te?"బిల్ విశ్లేషణ":"Bill insight"}</strong><span>${estimateText}</span></div></div>
    <div class="insight-card"><i class="fa-solid fa-leaf"></i><div><strong>${te?"వినియోగ చిట్కా":"Usage insight"}</strong><span>${usageText}</span></div></div>
    <div class="insight-card"><i class="fa-solid fa-lightbulb"></i><div><strong>${te?"ఆదా సూచనలు":"Saving tips"}</strong><span>${te?"LED బల్బులు వాడండి, అవసరంలేకపోతే ఉపకరణాలు ఆపండి, ఏసీ 24–26°C వద్ద ఉంచండి.":"Use LED bulbs, switch off idle appliances, and set AC cooling to 24–26°C. Estimated savings can reach 8–12%."}</span></div></div>
    <div class="insight-card"><i class="fa-solid fa-clock"></i><div><strong>${te?"రోజువారీ అంచనా":"Daily estimate"}</strong><span>${te?`సగటున రోజుకు ${daily.toFixed(1)} kWh.`:`Approximately ${daily.toFixed(1)} kWh per day over this period.`}</span></div></div>`;
  document.getElementById("dailyUsage").textContent = `${daily.toFixed(1)} kWh`;
  document.getElementById("savingPotential").textContent = te ? "12% వరకు" : "Up to 12%";
}

function resetCalculator() {
  document.getElementById("billForm").reset();
  document.getElementById("meterMultiplier").value = "1";
  document.getElementById("sanctionedLoad").value = "1";
  document.querySelectorAll(".field-group").forEach(g => { g.classList.remove("invalid"); g.querySelector(".error-text").textContent = ""; });
  document.getElementById("billResults").classList.add("hidden");
  document.getElementById("emptyState").classList.remove("hidden");
  document.getElementById("assistantContent").className = "assistant-content empty-assistant";
  document.getElementById("assistantContent").innerHTML = `<div class="assistant-orb"><i class="fa-solid fa-lightbulb"></i></div><h3>${translations[currentLanguage].assistantEmptyTitle}</h3><p>${translations[currentLanguage].assistantEmptyText}</p>`;
  currentBill = null;
  toast(currentLanguage === "te" ? "ఫారం రీసెట్ అయింది" : "Calculator reset");
}

function renderTariffSettings() {
  ["Domestic","Commercial"].forEach(category => {
    const container = document.getElementById(category === "Domestic" ? "domesticSlabs" : "commercialSlabs");
    container.innerHTML = tariffs[category].map((slab,index) => `
      <div class="slab-setting" data-category="${category}" data-index="${index}">
        <label>${slab.label}<input type="text" class="slab-label" value="${slab.label}"></label>
        <label>Limit<input type="number" class="slab-limit" min="0" step="1" value="${slab.limit === Infinity ? "" : slab.limit}" ${slab.limit === Infinity ? 'placeholder="∞"' : ""}></label>
        <label>₹/kWh<input type="number" class="slab-rate" min="0" step="0.01" value="${slab.rate}"></label>
      </div>`).join("");
  });
  document.getElementById("fixedCharge").value = tariffs.fixedCharge;
  document.getElementById("commercialFixedCharge").value = tariffs.commercialFixedCharge;
  document.getElementById("meterRent").value = tariffs.meterRent;
  document.getElementById("dutyRate").value = tariffs.dutyRate;
  document.getElementById("fppcaRate").value = tariffs.fppcaRate;
  document.getElementById("otherCharge").value = tariffs.otherCharge;
}

function saveTariffSettings() {
  let invalidSlabs = false;
  ["Domestic","Commercial"].forEach(category => {
    const rows = document.querySelectorAll(`.slab-setting[data-category="${category}"]`);
    const updated = [];
    rows.forEach((row,index) => {
      const value = row.querySelector(".slab-limit").value;
      const limit = value === "" ? Infinity : Number(value);
      updated.push({ limit, rate:Number(row.querySelector(".slab-rate").value)||0, label:row.querySelector(".slab-label").value.trim() || `Slab ${index+1}` });
    });
    if (updated.every(s => s.limit !== Infinity) || updated.filter(s => s.limit === Infinity).length > 1) {
      invalidSlabs = true;
      return;
    }
    tariffs[category] = updated;
  });
  if (invalidSlabs) {
    toast("Each tariff needs one final unlimited slab", "warning");
    return;
  }
  tariffs.fixedCharge = Number(document.getElementById("fixedCharge").value)||0;
  tariffs.commercialFixedCharge = Number(document.getElementById("commercialFixedCharge").value)||0;
  tariffs.meterRent = Number(document.getElementById("meterRent").value)||0;
  tariffs.dutyRate = Number(document.getElementById("dutyRate").value)||0;
  tariffs.fppcaRate = Number(document.getElementById("fppcaRate").value)||0;
  tariffs.otherCharge = Number(document.getElementById("otherCharge").value)||0;
  localStorage.setItem(STORAGE_KEYS.tariffs, JSON.stringify(serializeTariffs(tariffs)));
  toast(currentLanguage === "te" ? "టారిఫ్ సెట్టింగ్‌లు సేవ్ అయ్యాయి" : "Tariff settings saved");
  if (currentBill) calculateBill();
}

function getDemoRecords() {
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.records) || "[]");
  if (stored.length) return stored.slice(-6);
  return [
    {units:210,amount:1480},{units:195,amount:1390},{units:224,amount:1575},{units:188,amount:1320},{units:205,amount:1450},{units:180,amount:1260}
  ];
}

function initCharts() {
  Chart.defaults.color = getComputedStyle(document.body).getPropertyValue("--muted").trim();
  Chart.defaults.font.family = "'Manrope','Noto Sans Telugu',sans-serif";
  const grid = getComputedStyle(document.body).getPropertyValue("--line").trim();
  const records = getDemoRecords();
  charts.consumption = new Chart(document.getElementById("consumptionChart"), {
    type:"line",
    data:{labels:["Jul","Aug","Sep","Oct","Nov","Dec"],datasets:[{label:"Units",data:records.map(r=>r.units),borderColor:"#34d7cf",backgroundColor:"rgba(52,215,207,.10)",fill:true,tension:.38,borderWidth:2,pointRadius:3,pointBackgroundColor:"#34d7cf"}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false}},y:{grid:{color:grid},ticks:{callback:v=>v+" kWh"}}}}
  });
  charts.slab = new Chart(document.getElementById("slabChart"), {
    type:"doughnut",
    data:{labels:["0–50","51–100","101–200","Above"],datasets:[{data:[35,45,70,50],backgroundColor:["#367cff","#34d7cf","#9b78ff","#ffb84d"],borderWidth:0,hoverOffset:5}]},
    options:{responsive:true,maintainAspectRatio:false,cutout:"68%",plugins:{legend:{position:"bottom",labels:{boxWidth:7,boxHeight:7,padding:10,font:{size:8}}}}}
  });
  charts.bill = new Chart(document.getElementById("billChart"), {
    type:"bar",
    data:{labels:["Jul","Aug","Sep","Oct","Nov","Dec"],datasets:[{label:"₹ Bill",data:records.map(r=>r.amount),backgroundColor:["rgba(54,124,255,.45)","rgba(54,124,255,.55)","rgba(54,124,255,.65)","rgba(52,215,207,.55)","rgba(52,215,207,.75)","#367cff"],borderRadius:5,barThickness:12}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false}},y:{grid:{color:grid},ticks:{callback:v=>"₹"+v}}}}
  });
  updateAverageUsage(records);
}

function updateSlabChart(bill) {
  if (!charts.slab) return;
  charts.slab.data.labels = bill.rows.map(r=>r.label);
  charts.slab.data.datasets[0].data = bill.rows.map(r=>r.units);
  charts.slab.update();
  const records = getDemoRecords();
  charts.consumption.data.datasets[0].data = records.map(r=>r.units).concat(bill.units).slice(-6);
  charts.consumption.update();
  charts.bill.data.datasets[0].data = records.map(r=>r.amount).concat(bill.total).slice(-6);
  charts.bill.update();
  updateAverageUsage(records.concat([{units:bill.units,amount:bill.total}]).slice(-6));
}

function updateAnalyticsForBill(bill) {
  document.getElementById("avgUsage").textContent = `${bill.units.toLocaleString("en-IN",{maximumFractionDigits:1})} kWh`;
}

function updateAverageUsage(records) {
  if (!records.length) return;
  const avg = records.reduce((sum,r)=>sum+Number(r.units||0),0)/records.length;
  document.getElementById("avgUsage").textContent = `${avg.toFixed(0)} kWh`;
}

function saveRecord() {
  if (!currentBill) { toast("Calculate a bill before saving","warning"); return; }
  const records = JSON.parse(localStorage.getItem(STORAGE_KEYS.records)||"[]");
  records.push({ month:currentBill.month, units:currentBill.units, amount:Math.round(currentBill.total*100)/100 });
  localStorage.setItem(STORAGE_KEYS.records,JSON.stringify(records.slice(-12)));
  toast(currentLanguage === "te" ? "బిల్లింగ్ రికార్డు సేవ్ అయింది" : "Billing record saved");
  updateSlabChart(currentBill);
}

function copySummary() {
  if (!currentBill) return;
  const text = `AP Smart Electricity Bill — ESTIMATE\nConsumer: ${currentBill.name}\nMonth: ${formatMonth(currentBill.month)}\nCategory: ${currentBill.category}\nConsumed Units: ${currentBill.units} kWh\nEnergy Charges: ${formatCurrency(currentBill.energy)}\nFixed Charges: ${formatCurrency(currentBill.fixed)}\nCustomer Charge: ${formatCurrency(currentBill.customerCharge)}\nFPPCA: ${formatCurrency(currentBill.fppca)}\nMeter Rent: ${formatCurrency(currentBill.meterRent)}\nAdditional Charges: ${formatCurrency(currentBill.additional)}\nElectricity Duty: ${formatCurrency(currentBill.duty)}\nTOTAL PAYABLE: ${formatCurrency(currentBill.total)}\nNot an official DISCOM bill.`;
  navigator.clipboard.writeText(text).then(()=>toast("Bill summary copied")).catch(()=>toast("Unable to copy","error"));
}

function downloadCsv() {
  if (!currentBill) return;
  const rows = [
    ["AP Smart Electricity Bill - ESTIMATE"],
    ["Consumer Name",currentBill.name],["Service Number",currentBill.serviceNumber],["Category",currentBill.category],["Billing Month",formatMonth(currentBill.month)],
    ["Previous Reading",currentBill.previous],["Present Reading",currentBill.present],["Meter Multiplier",currentBill.multiplier],
    ["Consumed Units",currentBill.units],[],["Slab","Units","Rate","Amount"],
    ...currentBill.rows.map(r=>[r.label,r.units,r.rate,r.amount]),
    [],["Energy Charges",currentBill.energy],["Fixed Charges",currentBill.fixed],["Customer Charge",currentBill.customerCharge],["FPPCA",currentBill.fppca],["Meter Rent",currentBill.meterRent],["Other Charge",currentBill.otherCharge],
    ["Electricity Duty",currentBill.duty],["TOTAL PAYABLE",currentBill.total]
  ];
  const csv = rows.map(row=>row.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(",")).join("\n");
  const blob = new Blob([csv],{type:"text/csv;charset=utf-8"});
  const link = document.createElement("a"); link.href=URL.createObjectURL(blob); link.download=`AP_Electricity_Bill_${currentBill.month||"estimate"}.csv`; link.click(); URL.revokeObjectURL(link.href);
  toast("CSV downloaded");
}

function downloadPdf() {
  if (!currentBill) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.setFillColor(7,17,31); doc.rect(0,0,210,38,"F");
  doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(17); doc.text("AP SMART ELECTRICITY BILL",14,18);
  doc.setFontSize(9); doc.setFont("helvetica","normal"); doc.text("ESTIMATED BILL SUMMARY",14,27);
  doc.setTextColor(40,55,75); doc.setFontSize(10);
  doc.text(`Consumer: ${currentBill.name}`,14,48); doc.text(`Service Number: ${currentBill.serviceNumber||"N/A"}`,14,55);
  doc.text(`Category: ${currentBill.category}`,14,62); doc.text(`Billing Month: ${formatMonth(currentBill.month)}`,120,48);
  doc.text(`Previous Reading: ${currentBill.previous}`,120,55); doc.text(`Present Reading: ${currentBill.present}`,120,62);
  doc.text(`Meter Multiplier: ${currentBill.multiplier}`,120,69);
  doc.autoTable({ startY:78, head:[["Slab","Units","Rate","Amount"]], body:currentBill.rows.map(r=>[r.label,r.units.toFixed(2),formatCurrency(r.rate),formatCurrency(r.amount)]), theme:"grid", headStyles:{fillColor:[54,124,255]} });
  let y=doc.lastAutoTable.finalY+12;
  doc.setFont("helvetica","bold");
  doc.text(`Energy Charges: ${formatCurrency(currentBill.energy)}`,14,y);
  doc.text(`Fixed Charges: ${formatCurrency(currentBill.fixed)}`,14,y+8);
  doc.text(`Customer Charge: ${formatCurrency(currentBill.customerCharge)}`,14,y+16);
  doc.text(`FPPCA: ${formatCurrency(currentBill.fppca)}`,14,y+24);
  doc.text(`Meter Rent: ${formatCurrency(currentBill.meterRent)}`,14,y+32);
  doc.text(`Additional Charges: ${formatCurrency(currentBill.additional)}`,14,y+40);
  doc.text(`Electricity Duty: ${formatCurrency(currentBill.duty)}`,14,y+48);
  doc.setFillColor(54,124,255); doc.roundedRect(14,y+58,182,20,3,3,"F");
  doc.setTextColor(255,255,255); doc.setFontSize(13); doc.text(`TOTAL PAYABLE: ${formatCurrency(currentBill.total)}`,20,y+71);
  doc.setTextColor(130,140,150); doc.setFontSize(8); doc.text("This is an estimated calculation, not an official DISCOM bill.",14,280);
  doc.save(`AP_Electricity_Bill_${currentBill.month||"estimate"}.pdf`);
  toast("PDF downloaded");
}

function printBill() {
  if (!currentBill) return;
  window.print();
}

function applyLanguage(lang) {
  currentLanguage = lang;
  localStorage.setItem(STORAGE_KEYS.language,lang);
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (translations[lang][key]) el.textContent = translations[lang][key];
  });
  document.getElementById("languageToggle").querySelector("span").textContent = lang === "en" ? "EN / తెలు" : "తె / EN";
  if (currentBill) renderAssistant(currentBill);
}

function applyTheme(theme) {
  document.body.classList.toggle("light-mode",theme==="light");
  document.getElementById("themeToggle").innerHTML = theme==="light" ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
  localStorage.setItem(STORAGE_KEYS.theme,theme);
  if (charts.consumption) {
    const grid=getComputedStyle(document.body).getPropertyValue("--line").trim();
    Chart.defaults.color=getComputedStyle(document.body).getPropertyValue("--muted").trim();
    Object.values(charts).forEach(chart=>{ if(chart.options.scales?.y) chart.options.scales.y.grid.color=grid; chart.update(); });
  }
}

function bindEvents() {
  document.getElementById("billForm").addEventListener("submit",e=>{e.preventDefault();calculateBill();});
  document.getElementById("resetCalculator").addEventListener("click",resetCalculator);
  document.getElementById("resetTop").addEventListener("click",resetCalculator);
  document.getElementById("saveSettings").addEventListener("click",saveTariffSettings);
  document.getElementById("resetTariffs").addEventListener("click",()=>{
    tariffs=deepCopy(defaultTariffs);
    if (tariffs.Domestic) tariffs.Domestic.forEach(s=>{if(s.limit==="Infinity")s.limit=Infinity;});
    localStorage.removeItem(STORAGE_KEYS.tariffs);renderTariffSettings();toast("Demo tariff defaults restored");
  });
  document.getElementById("saveRecord").addEventListener("click",saveRecord);
  document.getElementById("copySummary").addEventListener("click",copySummary);
  document.getElementById("downloadCsv").addEventListener("click",downloadCsv);
  document.getElementById("downloadPdf").addEventListener("click",downloadPdf);
  document.getElementById("printBill").addEventListener("click",printBill);
  document.getElementById("themeToggle").addEventListener("click",()=>applyTheme(document.body.classList.contains("light-mode")?"dark":"light"));
  document.getElementById("languageToggle").addEventListener("click",()=>applyLanguage(currentLanguage==="en"?"te":"en"));
  document.getElementById("menuToggle").addEventListener("click",()=>{
    document.getElementById("sidebar").classList.add("open");document.getElementById("sidebarOverlay").classList.add("active");
  });
  document.getElementById("sidebarOverlay").addEventListener("click",()=>{
    document.getElementById("sidebar").classList.remove("open");document.getElementById("sidebarOverlay").classList.remove("active");
  });
  document.querySelectorAll(".side-nav .nav-link").forEach(link=>{
    link.addEventListener("click",()=>{document.querySelectorAll(".side-nav .nav-link").forEach(l=>l.classList.remove("active"));link.classList.add("active");document.getElementById("sidebar").classList.remove("open");document.getElementById("sidebarOverlay").classList.remove("active");});
  });
  document.querySelectorAll(".field-group input,.field-group select").forEach(el=>el.addEventListener("input",()=>{
    el.closest(".field-group")?.classList.remove("invalid");
  }));
}

document.addEventListener("DOMContentLoaded",()=>{
  renderTariffSettings();
  bindEvents();
  applyTheme(localStorage.getItem(STORAGE_KEYS.theme)||"dark");
  applyLanguage(currentLanguage);
  initCharts();
  const now=new Date();
  document.getElementById("billingMonth").value=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
});
