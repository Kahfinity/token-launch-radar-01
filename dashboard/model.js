// Launch Ledger — Browser Econometric Valuation, Survival Odds & Pro-Rata Farm Engine.
// Mirrors lib/model.ts arithmetic in pure client JS so the dashboard recomputes every row's
// implied_value_usd, Bayes 12m survival odds, and interactive T-bill carry break-even math live.
(function (global) {
  'use strict';

  function sectorFamily(category) {
    var c = (category || '').toLowerCase();
    if (c.indexOf('dex') >= 0 || c.indexOf('swap') >= 0 || c.indexOf('liquidity') >= 0) return 'spot_liquidity';
    if (c.indexOf('deriv') >= 0 || c.indexOf('option') >= 0 || c.indexOf('prediction') >= 0 || c.indexOf('perp') >= 0) return 'derivatives_markets';
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0 || c.indexOf('stable') >= 0) return 'credit_collateral';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('rwa') >= 0 || c.indexOf('cedefi') >= 0 || c.indexOf('basis') >= 0) return 'institutional_curators_rwa';
    if (c.indexOf('stak') >= 0 || c.indexOf('restak') >= 0) return 'security_restaking';
    if (c.indexOf('yield') >= 0 || c.indexOf('farm') >= 0 || c.indexOf('index') >= 0) return 'structured_yield';
    return 'chains_infra';
  }

  function categoryPriorOf(category, model) {
    var key = category || 'Other';
    if (Object.prototype.hasOwnProperty.call(model.category_priors, key)) {
      return model.category_priors[key];
    }
    var fam = sectorFamily(category);
    return model.family_priors[fam] || 0;
  }

  /**
   * Exact Huber IRLS valuation function from snapshot inputs (TVL, 7d growth, age with no token,
   * Empirical Bayes category log-multiple prior, and multi-chain footprint). No hardcoded names.
   */
  function recomputeImpliedValue(row, model) {
    var gClamped = Math.max(-55, Math.min(120, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var tvl7dAgo = row.tvl_usd / Math.max(0.45, 1 + gClamped / 100);
    var anchorTvl = 0.7 * row.tvl_usd + 0.3 * tvl7dAgo;
    var logTvl = Math.log(Math.max(anchorTvl, 1e5) / model.floor_usd);
    var catPrior = categoryPriorOf(row.category, model);
    var mom7d = Math.asinh(gClamped / 20);
    var age = row.age_days === null || row.age_days === undefined ? model.median_peer_age_days : row.age_days;
    var logAge = Math.log(Math.max(14, age) / 365);
    var chainCount = row.chains && row.chains.length ? row.chains.length : 1;
    var logChains = Math.log(1 + Math.max(1, chainCount));
    var b = model.beta;
    var logPred = b[0] + logTvl * b[1] + catPrior * b[2] + mom7d * b[3] + logAge * b[4] + logChains * b[5];
    var usd = Math.round(Math.exp(logPred));
    return Math.max(1, Math.min(100000000000000, usd));
  }

  /** Cure-mixture log-logistic launch time distribution F(t) = f0 + (1 - f0) * t^gamma / (t^gamma + tau0^gamma). */
  function hazardCdf(tDays, surv) {
    var tg = Math.pow(Math.max(1, tDays), surv.gamma);
    var t0g = Math.pow(surv.tau0_days, surv.gamma);
    return surv.f0 + (1 - surv.f0) * (tg / (tg + t0g));
  }

  /**
   * Conditional Bayes launch survival odds given a protocol still records no token on DefiLlama at age t:
   *   P(eventual | T > t, X) = pi(X)*(1 - F(t)) / (1 - pi(X)*F(t))
   *   P(12m TGE  | T > t, X) = pi(X)*(F(t+365) - F(t)) / (1 - pi(X)*F(t))
   */
  function conditionalSurvivalOdds(row, model) {
    var surv = model.survival;
    var base = surv.base_propensity;
    var pCat = surv.cat_propensity[row.category || 'Other'] || base;
    var chs = (row.chains || []).slice(0, 3);
    var pCh = base;
    if (chs.length > 0) {
      var sum = 0;
      for (var i = 0; i < chs.length; i++) sum += surv.chain_propensity[chs[i]] || base;
      pCh = Math.min(0.96, Math.max(0.04, sum / chs.length));
    }
    var logit0 = Math.log(base / (1 - base));
    var legacy = row.listed_at === null ? 1 : 0;
    var ltvl = Math.log(Math.max(row.tvl_usd, 1e5) / model.floor_usd);
    var lch = Math.log(1 + Math.max(1, row.chains ? row.chains.length : 1)) - Math.log(2);
    var g = Math.asinh(Math.max(-60, Math.min(120, row.change_7d || 0)) / 25);
    var x = [1, Math.log(pCat / (1 - pCat)) - logit0, Math.log(pCh / (1 - pCh)) - logit0, legacy, ltvl, lch, g, 0];
    var z = 0;
    for (var j = 0; j < x.length; j++) z += x[j] * (surv.beta_odds[j] || 0);
    z = Math.max(-16, Math.min(16, z));
    var pi = 1 / (1 + Math.exp(-z));
    var t = row.age_days === null || row.age_days === undefined ? 1600 : row.age_days;
    var Ft = hazardCdf(t, surv);
    var Ft12 = hazardCdf(t + 365, surv);
    var denom = Math.max(1e-6, 1 - pi * Ft);
    var eventual = Math.min(0.95, Math.max(0.03, (pi * (1 - Ft)) / denom));
    var odds12m = Math.min(eventual, Math.max(0.02, (pi * (Ft12 - Ft)) / denom));
    return { pi: pi, eventual: eventual, odds12m: odds12m };
  }

  /**
   * Interactive pro-rata farming & T-bill carry break-even calculator for custom capital, hold horizon, and T-bill rate.
   */
  function simulateFarmEconomics(row, capitalUsd, holdDays, tbillAprPct) {
    var eq = row.economics;
    var cap = Math.max(50, Number(capitalUsd) || eq.capital_usd);
    var days = Math.max(7, Number(holdDays) || eq.hold_days);
    var tbill = Math.max(0, Number(tbillAprPct));
    if (!isFinite(tbill)) tbill = eq.tbill_apr_pct;

    var weeks = Math.max(4, Math.round(days / 7));
    var gasTotal = Number((eq.gas_entry_exit_usd + weeks * eq.gas_weekly_usd).toFixed(2));
    var netSpreadApr = Number(Math.max(0.35, tbill - eq.native_yield_apr_pct).toFixed(2));
    var carryCost = Number((cap * (netSpreadApr / 100) * (days / 365)).toFixed(2));
    var allInCost = Number((gasTotal + carryCost).toFixed(2));
    var activeHours = Number((0.3 + weeks * 0.08).toFixed(2));
    var wageBarCost = Number((allInCost + activeHours * 25).toFixed(2));

    var g7d = Math.max(-35, Math.min(80, row.change_7d || 0));
    var crowding = Number(Math.max(0.85, Math.min(1.75, 1 + 0.35 * (g7d / 100) * (days / 30))).toFixed(3));
    var effTvl = Math.max(5000000, row.tvl_usd * crowding);
    var epochWeight = 0.48 * Math.min(1, days / 50);
    // implied_value_usd is calibrated on initial circulating market cap (~22.2% TGE float => 4.5x FDV bridge)
    var fdvMultiplier = eq.fdv_float_bridge || 4.5;
    var impliedSupplyBase = row.implied_value_usd * fdvMultiplier;
    var grossPayout = Number((impliedSupplyBase * (eq.assumed_airdrop_pct / 100) * epochWeight * (cap / effTvl)).toFixed(2));
    var netEv = Number((row.launch_odds_12m * grossPayout - allInCost).toFixed(2));
    var breakevenPct = Number(((allInCost / Math.max(1e-6, impliedSupplyBase * epochWeight * (cap / effTvl))) * 100).toFixed(2));
    var verdict = netEv >= activeHours * 25 ? 'PRIME_ALPHA' : netEv >= 0 ? 'CARRY_VIABLE' : 'THIN_PRO_RATA';

    return {
      capital_usd: cap,
      hold_days: days,
      gas_total_usd: gasTotal,
      carry_cost_usd: carryCost,
      all_in_cost_usd: allInCost,
      wage_bar_usd: wageBarCost,
      active_hours: activeHours,
      gross_payout_usd: grossPayout,
      odds_net_ev_usd: netEv,
      breakeven_pct: breakevenPct,
      verdict: verdict
    };
  }

  /** Verifies 100% arithmetic parity between board.json and live client model across all ranked rows + 758 sum. */
  function verifyBoardSync(data) {
    var acc = data.accounting;
    var totalSum = acc.watchlist_floor + acc.early_below_floor + acc.parent_linked_above_floor +
      acc.live_token_priced + acc.live_token_unpriced + acc.never_ranked_total;
    var matched = 0;
    var maxDiff = 0;
    for (var i = 0; i < data.rows.length; i++) {
      var r = data.rows[i];
      var recomputed = recomputeImpliedValue(r, data.model);
      var diff = Math.abs(recomputed - r.implied_value_usd);
      if (diff <= 1) matched++;
      if (diff > maxDiff) maxDiff = diff;
    }
    return {
      accountingExact: totalSum === acc.total_protocols,
      totalSum: totalSum,
      rowsMatched: matched,
      rowsTotal: data.rows.length,
      maxDollarDiff: maxDiff
    };
  }

  global.RadarModel = {
    sectorFamily: sectorFamily,
    categoryPriorOf: categoryPriorOf,
    recomputeImpliedValue: recomputeImpliedValue,
    conditionalSurvivalOdds: conditionalSurvivalOdds,
    simulateFarmEconomics: simulateFarmEconomics,
    verifyBoardSync: verifyBoardSync
  };
})(window);
