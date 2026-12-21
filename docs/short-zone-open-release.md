# Short zone breaks: release-only gate

This is an offline follow-up to the [observed-flight audit](short-zone-observed-flight.md).
Keep the same underneath non-man touch/lob pursuit rule (0–18 intended air yards).
Apply it only when the target is at least 3 yards from the nearest defender
in the release snapshot, the pocket pressure gap is at least 2.5 yards, and
the QB has not extended the play. Use only facts available before the pass
outcome, and apply the same eligibility to the forecast and resolved throw.
The original throw execution and exact target depth are not changed. The
experiment does not use the landing point, off-target roll, catch decision,
or contact outcome to decide eligibility. The underlying simulator still
chooses reacting defenders; this is not an end-to-end vision model.

The audit compiles a temporary in-memory worker. It compares every candidate
with the unmodified worker, explicitly asserts exact parity for all excluded
choices (including forecast and contact diagnostics), and reports gross outcome
swaps as well as net catch and pick counts. Browser-origin fixtures are
pre-snap game states evaluated at four fixed release times (0.82, 1.19, 1.55,
2.07 s), not actual played reps or NFL estimates. December 21–27 and
January 1–7 are simulated dates not used by the previous broad candidate's
comparison. The synthetic checks exercise outcomes and protected scopes under
distinct seeds. No gameplay files or releases are changed.

Reproduce the browser cohort from V6.99.38 assets:

```sh
AUDIT_ASSET_ROOT=/path/to/V6.99.38 AUDIT_SETTLE_ASSETS=1 \
AUDIT_DAYS=2026-12-21,2026-12-22,2026-12-23,2026-12-24,2026-12-25,2026-12-26,2026-12-27,2027-01-01,2027-01-02,2027-01-03,2027-01-04,2027-01-05,2027-01-06,2027-01-07 \
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py >/tmp/daily.json
node scripts/short_zone_open_release_audit.cjs /tmp/daily.json
```

For the two independent deterministic control cohorts (192 and 180
initial states), generate the same pressure, rollout, deep, and stock
inputs, then pass them to the same audit:

```sh
node - <<'JS'
const {fixture}=require('./scripts/open_pocket_audit.cjs');
const fs=require('node:fs');
for(const [n,seed,mod,day] of [[192,978511,4,'stress'],[180,931713,5,'mixed']]){
 const rows=Array.from({length:n},(_,i)=>{
  const x={...fixture(i,seed),day,snap:i};
  if(i%mod===1){
   x.s[0]='VERTICALS';x.s[6]=x.s[6].map((r,k)=>k<4?[r[0],[r[0][0],52]]:r);
  }else if(i%mod===2){
   x.extended=true;x.ex=.55;x.side=mod===4?(i%8===2?1:-1):(i%2?1:-1);
   x.scenarioInfo.playerRollout=true;
  }else if(i%mod===3){
   x.s[5]='Cover 3 Sim Pressure';x.scenarioInfo.rush=6;x.s[7]=x.s[7].slice(0,5);
  }
  return x;
 });
 fs.writeFileSync('/tmp/'+day+'.json',JSON.stringify(rows));
}
JS
node scripts/short_zone_open_release_audit.cjs /tmp/stress.json /tmp/mixed.json
```

## Result: no promotion

The V6.99.38 capture produced 70 unique Daily Five states, 4,140
paired throw choices and four unavailable releases. Across the two
synthetic cohorts and the browser cohort, all 23,102 choices outside
the narrow gate matched exactly (24,795 choices total). Examples
of protected browser scopes include 1,027 already-tight short
non-man touch/lob choices, 20 pressured/extended short non-man
touch/lob choices, and 44 deep choices of 30+ air yards. Scopes overlap;
do not sum category counts.

| Release-gated sample | Choices | New / lost catches | New / removed picks |
| --- | ---: | ---: | ---: |
| December 21–27 Daily Five | 262 | 20 / 1 | 1 / 1 |
| January 1–7 Daily Five | 299 | 37 / 5 | 6 / 7 |
| Daily Five also wide at forecast arrival | 190 | 0 / 0 | 0 / 0 |
| Synthetic stress | 473 | 1 / 0 | 0 / 0 |
| Synthetic mixed | 659 | 0 / 0 | 0 / 0 |

The browser cohort gained 51 net completions and lost one net pick,
but seven new picks still appeared on throws that were clean and open
at release. Two replaced prior catches. For the 3.75-air-yard Cover 4
Quick Game touch pass on the Dec 25 fixture, the target had 6.36 yards
of separation at release, but the original forecast was already only
0.54 yards at arrival. The original worker completed it; the candidate
added first-time defender contact at 0.77 seconds after release and
turned it into an interception. On Jan 1, the Cover 3 Sim Pressure
Stick lob changed from a tip to a pick by the same defender, 83 ms
earlier. These are simulator receipts, not claims about NFL play.

Do not ship the observed-flight replacement behind this gate. It
protects originally tight and pressured throws but cannot guarantee
the arrival lane stays safe. The next diagnosis should trace gross
catch/pick swaps at defender-ball contact, separating an earlier
arrival by an already-eligible defender from brand-new contact.
Use a fresh fixture cohort for any next candidate. Do not add a
post-outcome fallback, cherry-pick only net rates, or change the
routine catch or interception model to compensate.
