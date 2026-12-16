// Real Multi-Source Fundamentals Provider
// Supports Yahoo Finance quoteSummary v10, SEC EDGAR XBRL CompanyFacts (US Equities),
// Yahoo v8 1Y price/52W metadata, and deterministic catalog fallback when offline.

const SEC_HEADERS = {
  'User-Agent': 'ChartPhisherTerminal/1.0 (research@chartphisher.local)',
  'Accept': 'application/json'
};

function numRaw(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'object' && 'raw' in val) val = val.raw;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function toBillions(val) {
  const n = numRaw(val);
  if (n === null) return null;
  return Number((n / 1e9).toFixed(3));
}

function fmtDateIso(val) {
  const n = numRaw(val);
  if (!n) {
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) return val.slice(0, 10);
    return null;
  }
  const ms = n > 1e12 ? n : n * 1000;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function extractFactSeries(usGaap, tagCandidates, { formTypes, maxCount = 20, scale = 1e9 } = {}) {
  if (!usGaap || typeof usGaap !== 'object') return new Map();
  const out = new Map();
  for (const tag of tagCandidates) {
    const node = usGaap[tag];
    const units = node && node.units;
    if (!units) continue;
    const arr = units.USD || units['USD/shares'] || Object.values(units)[0];
    if (!Array.isArray(arr)) continue;

    for (const item of arr) {
      if (!item || !item.form || !formTypes.includes(item.form)) continue;
      if (item.val === undefined || item.val === null) continue;
      // Prefer full fiscal year (~300+ days) for 10-K flow metrics, single quarter (~70-110d) for 10-Q
      if (item.start && item.end) {
        const endMs = Date.parse(item.end);
        const startMs = Date.parse(item.start);
        const days = (endMs - startMs) / 86400000;
        if (!Number.isFinite(days)) continue;
        if (item.form === '10-K' && days < 260) continue;
        if (item.form === '10-Q' && (days < 60 || days > 125)) continue;
      }
      const key = item.form === '10-K'
        ? String(item.fy || (item.end ? item.end.slice(0, 4) : ''))
        : `${item.fy || (item.end ? item.end.slice(0, 4) : '')}-${item.fp || (item.end ? item.end.slice(0, 7) : '')}`;
      if (!key) continue;
      const filed = String(item.filed || '');
      const existing = out.get(key);
      if (existing && (!filed || filed <= existing.filed)) continue;
      const val = Number(item.val);
      if (!Number.isFinite(val)) continue;
      out.set(key, {
        period: item.form === '10-K' ? String(item.fy || item.end.slice(0, 4)) : `${item.fp || 'Q'} '${String(item.fy || item.end.slice(2, 4)).slice(-2)}`,
        endDate: item.end || '',
        filed,
        val: Number((val / scale).toFixed(3))
      });
    }
    if (out.size >= 4) break;
  }
  const sorted = Array.from(out.values()).sort((a, b) => String(a.endDate).localeCompare(String(b.endDate)));
  return new Map(sorted.slice(-maxCount).map((v) => [v.endDate || v.period, v]));
}

function parseSecCompanyFacts(json) {
  const usGaap = json && json.facts && json.facts['us-gaap'];
  if (!usGaap) return null;

  const buildStatements = (formTypes, maxCount) => {
    const revMap = extractFactSeries(usGaap, [
      'RevenueFromContractWithCustomerExcludingAssessedTax',
      'Revenues',
      'SalesRevenueNet',
      'RevenueFromContractWithCustomerIncludingAssessedTax'
    ], { formTypes, maxCount });
    const gpMap = extractFactSeries(usGaap, ['GrossProfit'], { formTypes, maxCount });
    const opMap = extractFactSeries(usGaap, ['OperatingIncomeLoss'], { formTypes, maxCount });
    const niMap = extractFactSeries(usGaap, ['NetIncomeLoss', 'ProfitLoss'], { formTypes, maxCount });
    const epsMap = extractFactSeries(usGaap, ['EarningsPerShareDiluted', 'EarningsPerShareBasic'], { formTypes, maxCount, scale: 1 });
    const assetsMap = extractFactSeries(usGaap, ['Assets'], { formTypes, maxCount });
    const liabMap = extractFactSeries(usGaap, ['Liabilities'], { formTypes, maxCount });
    const eqMap = extractFactSeries(usGaap, ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'], { formTypes, maxCount });
    const debtMap = extractFactSeries(usGaap, ['LongTermDebtAndCapitalLeaseObligations', 'LongTermDebtNoncurrent', 'LongTermDebt'], { formTypes, maxCount });
    const cashMap = extractFactSeries(usGaap, ['CashAndCashEquivalentsAtCarryingValue'], { formTypes, maxCount });
    const ocfMap = extractFactSeries(usGaap, ['NetCashProvidedByUsedInOperatingActivities'], { formTypes, maxCount });
    const capexMap = extractFactSeries(usGaap, ['PaymentsToAcquirePropertyPlantAndEquipment'], { formTypes, maxCount });

    const allDates = Array.from(new Set([...revMap.keys(), ...niMap.keys(), ...assetsMap.keys()]))
      .sort()
      .slice(-maxCount);

    const income = [];
    const balance = [];
    const cashflow = [];

    for (const dk of allDates) {
      const label = (revMap.get(dk) || niMap.get(dk) || assetsMap.get(dk))?.period || dk;
      const rev = revMap.get(dk)?.val ?? null;
      const gp = gpMap.get(dk)?.val ?? null;
      const opInc = opMap.get(dk)?.val ?? null;
      const netInc = niMap.get(dk)?.val ?? null;
      const eps = epsMap.get(dk)?.val ?? null;
      if (rev !== null || netInc !== null) {
        income.push({ period: label, endDate: dk, revenueB: rev, grossProfitB: gp, operatingIncomeB: opInc, netIncomeB: netInc, eps });
      }
      const assets = assetsMap.get(dk)?.val ?? null;
      const liab = liabMap.get(dk)?.val ?? null;
      const eq = eqMap.get(dk)?.val ?? null;
      const debt = debtMap.get(dk)?.val ?? null;
      const cash = cashMap.get(dk)?.val ?? null;
      if (assets !== null || eq !== null) {
        balance.push({ period: label, endDate: dk, assetsB: assets, liabilitiesB: liab, equityB: eq, debtB: debt, cashB: cash });
      }
      const ocf = ocfMap.get(dk)?.val ?? null;
      const capex = capexMap.get(dk)?.val ?? null;
      const fcf = (ocf !== null && capex !== null) ? Number((ocf - Math.abs(capex)).toFixed(3)) : null;
      if (ocf !== null) {
        cashflow.push({ period: label, endDate: dk, operatingCashFlowB: ocf, capexB: capex, freeCashFlowB: fcf });
      }
    }
    return { income, balance, cashflow };
  };

  const annual = buildStatements(['10-K'], 20);
  const quarterly = buildStatements(['10-Q'], 32);
  if (annual.income.length === 0 && quarterly.income.length === 0) return null;
  return { entityName: json.entityName || '', annual, quarterly };
}

function parseYahooQuoteSummary(payload) {
  const res = payload && payload.quoteSummary && payload.quoteSummary.result && payload.quoteSummary.result[0];
  if (!res) return null;

  const fd = res.financialData || {};
  const ks = res.defaultKeyStatistics || {};
  const sd = res.summaryDetail || {};
  const ap = res.assetProfile || {};
  const cal = res.calendarEvents || {};

  const mapPeriodLabel = (dtRaw, isQuarter) => {
    const iso = fmtDateIso(dtRaw);
    if (!iso) return '--';
    if (!isQuarter) return iso.slice(0, 4);
    const m = Number(iso.slice(5, 7));
    const q = Math.ceil(m / 3);
    return `Q${q}'${iso.slice(2, 4)}`;
  };

  const mapStatements = (isQuarter) => {
    const incArr = ((isQuarter ? res.incomeStatementHistoryQuarterly : res.incomeStatementHistory)?.incomeStatementHistory) || [];
    const balArr = ((isQuarter ? res.balanceSheetHistoryQuarterly : res.balanceSheetHistory)?.balanceSheetStatements) || [];
    const cfArr = ((isQuarter ? res.cashflowStatementHistoryQuarterly : res.cashflowStatementHistory)?.cashflowStatements) || [];

    const sortAsc = (a, b) => (numRaw(a.endDate) || 0) - (numRaw(b.endDate) || 0);

    const income = [...incArr].sort(sortAsc).map((r) => ({
      period: mapPeriodLabel(r.endDate, isQuarter),
      endDate: fmtDateIso(r.endDate) || '',
      revenueB: toBillions(r.totalRevenue),
      grossProfitB: toBillions(r.grossProfit),
      operatingIncomeB: toBillions(r.operatingIncome),
      netIncomeB: toBillions(r.netIncome),
      eps: numRaw(r.dilutedEPS)
    }));

    const balance = [...balArr].sort(sortAsc).map((r) => ({
      period: mapPeriodLabel(r.endDate, isQuarter),
      endDate: fmtDateIso(r.endDate) || '',
      assetsB: toBillions(r.totalAssets),
      liabilitiesB: toBillions(r.totalLiab),
      equityB: toBillions(r.totalStockholderEquity),
      debtB: toBillions(r.longTermDebt || r.shortLongTermDebt),
      cashB: toBillions(r.cash)
    }));

    const cashflow = [...cfArr].sort(sortAsc).map((r) => {
      const ocf = toBillions(r.totalCashFromOperatingActivities);
      const capex = toBillions(r.capitalExpenditures);
      const fcf = (ocf !== null && capex !== null) ? Number((ocf - Math.abs(capex)).toFixed(3)) : null;
      return {
        period: mapPeriodLabel(r.endDate, isQuarter),
        endDate: fmtDateIso(r.endDate) || '',
        operatingCashFlowB: ocf,
        capexB: capex,
        freeCashFlowB: fcf
      };
    });

    return { income, balance, cashflow };
  };

  const earningsDates = ((cal.earnings && cal.earnings.earningsDate) || []).map(d => fmtDateIso(d)).filter(Boolean);
  const exDivDate = fmtDateIso(cal.exDividendDate || sd.exDividendDate);
  const mcapRaw = numRaw(sd.marketCap) ?? numRaw(ks.enterpriseValue);

  return {
    sector: ap.sector || null,
    industry: ap.industry || null,
    website: ap.website || null,
    currency: fd.financialCurrency || sd.currency || 'USD',
    price: numRaw(fd.currentPrice) ?? numRaw(sd.regularMarketPreviousClose),
    marketCapB: mcapRaw ? Number((mcapRaw / 1e9).toFixed(2)) : null,
    peRatio: numRaw(sd.trailingPE),
    forwardPe: numRaw(sd.forwardPE) ?? numRaw(ks.forwardPE),
    priceToBook: numRaw(ks.priceToBook),
    eps: numRaw(ks.trailingEps),
    forwardEps: numRaw(ks.forwardEps),
    roePct: numRaw(fd.returnOnEquity) !== null ? Number((numRaw(fd.returnOnEquity) * 100).toFixed(2)) : null,
    roaPct: numRaw(fd.returnOnAssets) !== null ? Number((numRaw(fd.returnOnAssets) * 100).toFixed(2)) : null,
    profitMarginPct: numRaw(fd.profitMargins) !== null ? Number((numRaw(fd.profitMargins) * 100).toFixed(2)) : null,
    operatingMarginPct: numRaw(fd.operatingMargins) !== null ? Number((numRaw(fd.operatingMargins) * 100).toFixed(2)) : null,
    debtToEquity: numRaw(fd.debtToEquity) !== null ? Number((numRaw(fd.debtToEquity) / 100).toFixed(2)) : null,
    currentRatio: numRaw(fd.currentRatio),
    revenueB: toBillions(fd.totalRevenue),
    freeCashFlowB: toBillions(fd.freeCashflow),
    dividendYieldPct: numRaw(sd.dividendYield) !== null ? Number((numRaw(sd.dividendYield) * 100).toFixed(2)) : null,
    fiftyTwoWeekHigh: numRaw(sd.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: numRaw(sd.fiftyTwoWeekLow),
    targetMeanPrice: numRaw(fd.targetMeanPrice),
    nextEarningsDate: earningsDates[0] || null,
    exDividendDate: exDivDate,
    annual: mapStatements(false),
    quarterly: mapStatements(true)
  };
}

function parseFmpStatements(profileArr, ratiosArr, incAnn, incQtr, balAnn, balQtr, cfAnn, cfQtr) {
  const prof = Array.isArray(profileArr) ? profileArr[0] : profileArr;
  const rat = Array.isArray(ratiosArr) ? ratiosArr[0] : ratiosArr;
  const mapInc = (arr, isQ) => (Array.isArray(arr) ? [...arr].reverse() : []).map((r) => {
    const dt = String(r.date || '').slice(0, 10);
    const label = isQ ? `${r.period || 'Q'}'${dt.slice(2, 4)}` : (r.calendarYear || dt.slice(0, 4) || '--');
    return {
      period: label,
      endDate: dt,
      revenueB: toBillions(r.revenue),
      grossProfitB: toBillions(r.grossProfit),
      operatingIncomeB: toBillions(r.operatingIncome),
      netIncomeB: toBillions(r.netIncome),
      eps: numRaw(r.epsdiluted ?? r.eps)
    };
  });
  const mapBal = (arr, isQ) => (Array.isArray(arr) ? [...arr].reverse() : []).map((r) => {
    const dt = String(r.date || '').slice(0, 10);
    const label = isQ ? `${r.period || 'Q'}'${dt.slice(2, 4)}` : (r.calendarYear || dt.slice(0, 4) || '--');
    return {
      period: label,
      endDate: dt,
      assetsB: toBillions(r.totalAssets),
      liabilitiesB: toBillions(r.totalLiabilities),
      equityB: toBillions(r.totalStockholdersEquity),
      debtB: toBillions(r.totalDebt ?? r.longTermDebt),
      cashB: toBillions(r.cashAndCashEquivalents)
    };
  });
  const mapCf = (arr, isQ) => (Array.isArray(arr) ? [...arr].reverse() : []).map((r) => {
    const dt = String(r.date || '').slice(0, 10);
    const label = isQ ? `${r.period || 'Q'}'${dt.slice(2, 4)}` : (r.calendarYear || dt.slice(0, 4) || '--');
    return {
      period: label,
      endDate: dt,
      operatingCashFlowB: toBillions(r.operatingCashFlow),
      capexB: toBillions(r.capitalExpenditure),
      freeCashFlowB: toBillions(r.freeCashFlow)
    };
  });

  const annual = { income: mapInc(incAnn, false), balance: mapBal(balAnn, false), cashflow: mapCf(cfAnn, false) };
  const quarterly = { income: mapInc(incQtr, true), balance: mapBal(balQtr, true), cashflow: mapCf(cfQtr, true) };
  if (!annual.income.length && !quarterly.income.length) return null;

  return {
    source: 'fmp_institutional',
    sector: prof?.sector || null,
    industry: prof?.industry || null,
    currency: prof?.currency || null,
    price: numRaw(prof?.price),
    marketCapB: toBillions(prof?.mktCap),
    peRatio: numRaw(rat?.priceEarningsRatioTTM ?? rat?.peRatioTTM),
    roePct: numRaw(rat?.returnOnEquityTTM) !== null ? Number((numRaw(rat.returnOnEquityTTM) * 100).toFixed(2)) : null,
    roaPct: numRaw(rat?.returnOnAssetsTTM) !== null ? Number((numRaw(rat.returnOnAssetsTTM) * 100).toFixed(2)) : null,
    debtToEquity: numRaw(rat?.debtEquityRatioTTM),
    profitMarginPct: numRaw(rat?.netProfitMarginTTM) !== null ? Number((numRaw(rat.netProfitMarginTTM) * 100).toFixed(2)) : null,
    dividendYieldPct: numRaw(rat?.dividendYieldTTM) !== null ? Number((numRaw(rat.dividendYieldTTM) * 100).toFixed(2)) : null,
    annual,
    quarterly
  };
}

function parseEodhdFundamentals(payload) {
  if (!payload || !payload.Financials) return null;
  const gen = payload.General || {};
  const hl = payload.Highlights || {};
  const val = payload.Valuation || {};
  const fin = payload.Financials || {};

  const mapByPeriod = (sectionObj, isQ, mapper) => {
    const entries = Object.entries(sectionObj || {})
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(isQ ? -32 : -20);
    return entries.map(([dt, row]) => {
      const m = Number(dt.slice(5, 7));
      const label = isQ ? `Q${Math.max(1, Math.ceil(m / 3))}'${dt.slice(2, 4)}` : dt.slice(0, 4);
      return mapper(label, dt, row || {});
    });
  };

  const buildSet = (periodKey, isQ) => ({
    income: mapByPeriod(fin.Income_Statement?.[periodKey], isQ, (period, endDate, r) => ({
      period,
      endDate,
      revenueB: toBillions(r.totalRevenue),
      grossProfitB: toBillions(r.grossProfit),
      operatingIncomeB: toBillions(r.operatingIncome),
      netIncomeB: toBillions(r.netIncome),
      eps: numRaw(r.dilutedEPS ?? r.eps)
    })),
    balance: mapByPeriod(fin.Balance_Sheet?.[periodKey], isQ, (period, endDate, r) => ({
      period,
      endDate,
      assetsB: toBillions(r.totalAssets),
      liabilitiesB: toBillions(r.totalLiab),
      equityB: toBillions(r.totalStockholderEquity),
      debtB: toBillions(r.longTermDebt ?? r.shortLongTermDebtTotal),
      cashB: toBillions(r.cash)
    })),
    cashflow: mapByPeriod(fin.Cash_Flow?.[periodKey], isQ, (period, endDate, r) => ({
      period,
      endDate,
      operatingCashFlowB: toBillions(r.totalCashFromOperatingActivities),
      capexB: toBillions(r.capitalExpenditures),
      freeCashFlowB: toBillions(r.freeCashFlow)
    }))
  });

  const annual = buildSet('yearly', false);
  const quarterly = buildSet('quarterly', true);
  if (!annual.income.length && !quarterly.income.length) return null;

  return {
    source: 'eodhd_institutional',
    name: gen.Name || null,
    sector: gen.Sector || null,
    industry: gen.Industry || null,
    currency: gen.CurrencyCode || null,
    marketCapB: toBillions(hl.MarketCapitalization),
    peRatio: numRaw(hl.PERatio ?? val.TrailingPE),
    forwardPe: numRaw(val.ForwardPE),
    priceToBook: numRaw(val.PriceBookMRQ),
    eps: numRaw(hl.EarningsShare),
    roePct: numRaw(hl.ReturnOnEquityTTM) !== null ? Number((numRaw(hl.ReturnOnEquityTTM) * 100).toFixed(2)) : null,
    roaPct: numRaw(hl.ReturnOnAssetsTTM) !== null ? Number((numRaw(hl.ReturnOnAssetsTTM) * 100).toFixed(2)) : null,
    profitMarginPct: numRaw(hl.ProfitMargin) !== null ? Number((numRaw(hl.ProfitMargin) * 100).toFixed(2)) : null,
    dividendYieldPct: numRaw(hl.DividendYield) !== null ? Number((numRaw(hl.DividendYield) * 100).toFixed(2)) : null,
    fiftyTwoWeekHigh: numRaw(payload.Technicals?.['52WeekHigh']),
    fiftyTwoWeekLow: numRaw(payload.Technicals?.['52WeekLow']),
    nextEarningsDate: fmtDateIso(hl.MostRecentQuarter),
    annual,
    quarterly
  };
}

function createFinancialsProvider({ fetchHttpsJson, getSecCikForSymbol, env = process.env }) {
  async function loadRealFundamentals(sym, meta) {
    let dataSource = 'catalog_estimate';
    let livePrice = meta.base || 0;
    let fiftyTwoWeekHigh = null;
    let fiftyTwoWeekLow = null;
    let currency = (sym.endsWith('.NS') || sym.endsWith('.BO')) ? 'INR' : 'USD';

    let yChartMeta = null;
    let ySummary = null;
    let secParsed = null;
    let instParsed = null;

    if (meta.type !== 'Crypto' && meta.type !== 'Forex') {
      const fmpKey = String(env.FMP_API_KEY || '').trim();
      const eodhdKey = String(env.EODHD_API_KEY || '').trim();

      const modules = [
        'financialData',
        'defaultKeyStatistics',
        'summaryDetail',
        'assetProfile',
        'calendarEvents',
        'incomeStatementHistory',
        'incomeStatementHistoryQuarterly',
        'balanceSheetHistory',
        'balanceSheetHistoryQuarterly',
        'cashflowStatementHistory',
        'cashflowStatementHistoryQuarterly'
      ].join(',');

      const jobs = [
        fetchHttpsJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1y`).catch(() => null),
        fetchHttpsJson(`https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(sym)}?modules=${modules}`).catch(() => null)
      ];

      const cik = typeof getSecCikForSymbol === 'function' ? getSecCikForSymbol(sym) : null;
      if (cik) {
        const paddedCik = String(cik).replace(/\D/g, '').padStart(10, '0');
        jobs.push(
          fetchHttpsJson(`https://data.sec.gov/api/xbrl/companyfacts/CIK${paddedCik}.json`, { headers: SEC_HEADERS }).catch(() => null)
        );
      } else {
        jobs.push(Promise.resolve(null));
      }

      if (fmpKey) {
        jobs.push(
          Promise.all([
            fetchHttpsJson(`https://financialmodelingprep.com/api/v3/profile/${encodeURIComponent(sym)}?apikey=${encodeURIComponent(fmpKey)}`).catch(() => null),
            fetchHttpsJson(`https://financialmodelingprep.com/api/v3/ratios-ttm/${encodeURIComponent(sym)}?apikey=${encodeURIComponent(fmpKey)}`).catch(() => null),
            fetchHttpsJson(`https://financialmodelingprep.com/api/v3/income-statement/${encodeURIComponent(sym)}?limit=20&apikey=${encodeURIComponent(fmpKey)}`).catch(() => null),
            fetchHttpsJson(`https://financialmodelingprep.com/api/v3/income-statement/${encodeURIComponent(sym)}?period=quarter&limit=32&apikey=${encodeURIComponent(fmpKey)}`).catch(() => null),
            fetchHttpsJson(`https://financialmodelingprep.com/api/v3/balance-sheet-statement/${encodeURIComponent(sym)}?limit=20&apikey=${encodeURIComponent(fmpKey)}`).catch(() => null),
            fetchHttpsJson(`https://financialmodelingprep.com/api/v3/balance-sheet-statement/${encodeURIComponent(sym)}?period=quarter&limit=32&apikey=${encodeURIComponent(fmpKey)}`).catch(() => null),
            fetchHttpsJson(`https://financialmodelingprep.com/api/v3/cash-flow-statement/${encodeURIComponent(sym)}?limit=20&apikey=${encodeURIComponent(fmpKey)}`).catch(() => null),
            fetchHttpsJson(`https://financialmodelingprep.com/api/v3/cash-flow-statement/${encodeURIComponent(sym)}?period=quarter&limit=32&apikey=${encodeURIComponent(fmpKey)}`).catch(() => null)
          ]).then(args => parseFmpStatements(...args)).catch(() => null)
        );
      } else if (eodhdKey) {
        const eodSym = sym.endsWith('.NS') ? sym.replace(/\.NS$/, '.NSE') : (sym.endsWith('.BO') ? sym.replace(/\.BO$/, '.BSE') : (sym.includes('.') ? sym : `${sym}.US`));
        jobs.push(
          fetchHttpsJson(`https://eodhd.com/api/fundamentals/${encodeURIComponent(eodSym)}?api_token=${encodeURIComponent(eodhdKey)}&fmt=json`)
            .then(raw => parseEodhdFundamentals(raw))
            .catch(() => null)
        );
      } else {
        jobs.push(Promise.resolve(null));
      }

      const [chartRaw, summaryRaw, secRaw, institutionalRaw] = await Promise.all(jobs);
      instParsed = institutionalRaw;

      const result = chartRaw && chartRaw.chart && chartRaw.chart.result && chartRaw.chart.result[0];
      if (result && result.meta) {
        yChartMeta = result.meta;
        if (Number.isFinite(result.meta.regularMarketPrice)) livePrice = result.meta.regularMarketPrice;
        if (Number.isFinite(result.meta.fiftyTwoWeekHigh)) fiftyTwoWeekHigh = result.meta.fiftyTwoWeekHigh;
        if (Number.isFinite(result.meta.fiftyTwoWeekLow)) fiftyTwoWeekLow = result.meta.fiftyTwoWeekLow;
        if (result.meta.currency) currency = result.meta.currency;
      }

      ySummary = parseYahooQuoteSummary(summaryRaw);
      secParsed = parseSecCompanyFacts(secRaw);
    }

    const preferStatements = () => {
      if (instParsed && instParsed.annual && instParsed.annual.income.length > 0) {
        return { annual: instParsed.annual, quarterly: instParsed.quarterly, source: instParsed.source };
      }
      const yHasAnnual = ySummary && ySummary.annual && ySummary.annual.income.length > 0;
      const sHasAnnual = secParsed && secParsed.annual && secParsed.annual.income.length > 0;
      if (sHasAnnual && (!yHasAnnual || secParsed.annual.income.length >= ySummary.annual.income.length)) {
        return { annual: secParsed.annual, quarterly: secParsed.quarterly.income.length ? secParsed.quarterly : (ySummary ? ySummary.quarterly : { income: [], balance: [], cashflow: [] }), source: 'sec_edgar_xbrl' };
      }
      if (yHasAnnual) {
        return { annual: ySummary.annual, quarterly: ySummary.quarterly, source: 'yahoo_fundamentals' };
      }
      return null;
    };

    const stmts = preferStatements();
    if (stmts) dataSource = stmts.source;
    else if (ySummary || yChartMeta) dataSource = 'yahoo_quote_plus_model';

    const mcapB = instParsed?.marketCapB ?? ySummary?.marketCapB ?? meta.mcap ?? 0;
    const pe = instParsed?.peRatio ?? ySummary?.peRatio ?? meta.pe ?? 0;
    const eps = instParsed?.eps ?? ySummary?.eps ?? meta.eps ?? 0;
    const latestAnnual = stmts && stmts.annual.income.length ? stmts.annual.income[stmts.annual.income.length - 1] : null;
    const latestBal = stmts && stmts.annual.balance.length ? stmts.annual.balance[stmts.annual.balance.length - 1] : null;
    const latestCf = stmts && stmts.annual.cashflow.length ? stmts.annual.cashflow[stmts.annual.cashflow.length - 1] : null;

    const revB = (latestAnnual && latestAnnual.revenueB != null)
      ? latestAnnual.revenueB
      : ((ySummary && ySummary.revenueB != null) ? ySummary.revenueB : (mcapB > 0 ? Number((mcapB * (meta.type === 'India Stocks' ? 0.28 : 0.22)).toFixed(2)) : 0));
    const netB = (latestAnnual && latestAnnual.netIncomeB != null)
      ? latestAnnual.netIncomeB
      : (revB > 0 && pe > 0 ? Number((mcapB / pe).toFixed(2)) : 0);

    let roePct = (ySummary && ySummary.roePct != null) ? ySummary.roePct : (instParsed && instParsed.roePct != null ? instParsed.roePct : null);
    if (roePct === null && latestAnnual?.netIncomeB != null && latestBal?.equityB > 0) {
      roePct = Number(((latestAnnual.netIncomeB / latestBal.equityB) * 100).toFixed(1));
    }
    if (roePct === null) {
      roePct = pe > 0 ? Number(Math.min(48, Math.max(8, 340 / pe)).toFixed(1)) : 0;
    }

    let debtToEquity = (ySummary && ySummary.debtToEquity) ?? null;
    if (debtToEquity === null && latestBal?.debtB != null && latestBal?.equityB > 0) {
      debtToEquity = Number((latestBal.debtB / latestBal.equityB).toFixed(2));
    }
    if (debtToEquity === null) {
      debtToEquity = meta.sector === 'Banking' ? 1.45 : (mcapB > 0 ? 0.38 : 0);
    }

    const fallbackQuarters = revB > 0 ? [
      { period: 'Q1', quarter: 'Q1', revenueB: Number((revB * 0.23).toFixed(2)), grossProfitB: Number((revB * 0.11).toFixed(2)), operatingIncomeB: Number((netB * 0.28).toFixed(2)), netIncomeB: Number((netB * 0.22).toFixed(2)) },
      { period: 'Q2', quarter: 'Q2', revenueB: Number((revB * 0.24).toFixed(2)), grossProfitB: Number((revB * 0.115).toFixed(2)), operatingIncomeB: Number((netB * 0.30).toFixed(2)), netIncomeB: Number((netB * 0.24).toFixed(2)) },
      { period: 'Q3', quarter: 'Q3', revenueB: Number((revB * 0.26).toFixed(2)), grossProfitB: Number((revB * 0.125).toFixed(2)), operatingIncomeB: Number((netB * 0.32).toFixed(2)), netIncomeB: Number((netB * 0.26).toFixed(2)) },
      { period: 'Q4', quarter: 'Q4', revenueB: Number((revB * 0.27).toFixed(2)), grossProfitB: Number((revB * 0.13).toFixed(2)), operatingIncomeB: Number((netB * 0.34).toFixed(2)), netIncomeB: Number((netB * 0.28).toFixed(2)) }
    ] : [];

    const quarters = stmts && stmts.quarterly.income.length
      ? stmts.quarterly.income.slice(-4).map((q) => ({
        quarter: q.period,
        revenueB: q.revenueB,
        netIncomeB: q.netIncomeB
      }))
      : fallbackQuarters;

    return {
      ok: true,
      symbol: sym,
      name: (secParsed && secParsed.entityName) || meta.name,
      assetClass: meta.type,
      sector: (ySummary && ySummary.sector) || meta.sector,
      industry: (ySummary && ySummary.industry) || null,
      currency,
      dataSource,
      price: (ySummary && ySummary.price) || livePrice,
      marketCapB: mcapB,
      peRatio: pe != null ? Number(Number(pe).toFixed(2)) : 0,
      forwardPe: (ySummary && ySummary.forwardPe != null) ? Number(ySummary.forwardPe.toFixed(2)) : null,
      priceToBook: (ySummary && ySummary.priceToBook != null) ? Number(ySummary.priceToBook.toFixed(2)) : null,
      eps: eps != null ? Number(Number(eps).toFixed(2)) : 0,
      roePct,
      roaPct: (ySummary && ySummary.roaPct != null) ? ySummary.roaPct : (instParsed?.roaPct ?? null),
      profitMarginPct: (ySummary && ySummary.profitMarginPct != null) ? ySummary.profitMarginPct : (revB > 0 && netB != null ? Number(((netB / revB) * 100).toFixed(1)) : null),
      operatingMarginPct: (ySummary && ySummary.operatingMarginPct) ?? null,
      debtToEquity,
      currentRatio: (ySummary && ySummary.currentRatio) ?? null,
      revenueB: revB,
      netIncomeB: netB,
      freeCashFlowB: (ySummary && ySummary.freeCashFlowB) ?? (latestCf && latestCf.freeCashFlowB) ?? null,
      fiftyTwoWeekHigh: (ySummary && ySummary.fiftyTwoWeekHigh) ?? fiftyTwoWeekHigh,
      fiftyTwoWeekLow: (ySummary && ySummary.fiftyTwoWeekLow) ?? fiftyTwoWeekLow,
      targetMeanPrice: (ySummary && ySummary.targetMeanPrice) ?? null,
      dividendYieldPct: (ySummary && ySummary.dividendYieldPct) ?? (pe > 0 && meta.type !== 'Crypto' ? Number(((eps / Math.max(1, livePrice)) * 28).toFixed(2)) : 0),
      nextEarningsDate: (ySummary && ySummary.nextEarningsDate) || null,
      exDividendDate: (ySummary && ySummary.exDividendDate) || null,
      quarters,
      statements: {
        annual: stmts ? stmts.annual : { income: [], balance: [], cashflow: [] },
        quarterly: stmts ? stmts.quarterly : { income: fallbackQuarters, balance: [], cashflow: [] }
      }
    };
  }

  return {
    loadRealFundamentals,
    parseSecCompanyFacts,
    parseYahooQuoteSummary,
    parseFmpStatements,
    parseEodhdFundamentals
  };
}

module.exports = {
  SEC_HEADERS,
  parseSecCompanyFacts,
  parseYahooQuoteSummary,
  parseFmpStatements,
  parseEodhdFundamentals,
  createFinancialsProvider
};
