# Short zone breaks from observed ball movement

This is an offline follow-up to [which movement took away an open short
throw](open-pocket-defender-closure.md). Do not treat the candidate as a
live patch or an estimate of real NFL catch rates.

Keep the existing release, selected defenders, reaction delay, pre-throw
positions, acceleration, speed and catch/contact rules. Change only the
pursuit point for underneath non-man defenders on modeled touch and lob
passes with 0–18 intended air yards. Instead of looking up a point
farther along the planned flight, estimate the near-term path from two
visible positions on that flight, lagged by 90 ms and spaced 80 ms
apart. Extrapolate 240 ms from that observation. This is a bounded lookahead,
not a reaction delay or speed slider. The scope gate and existing reaction
selection still use information from the simulator; this is not an
end-to-end defender vision model and does not claim to replace one.

The test preserves direct, accounting-relevant result categories and
compares fixed receiver, throw type and release time at 0.82, 1.19,
1.55 and 2.07 s. Ineligible choices must be exactly identical down
to the recorded contact details and probabilities. The comparison does
not select an arm after seeing the result. Synthetic variations are
correlated simulated choices, not athlete tracking observations.

Run against verified V6.99.38 assets:
```sh
AUDIT_ASSET_ROOT=/path/to/V6.99.38 AUDIT_SETTLE_ASSETS=1 \
AUDIT_DAYS=14,15,16,17,18,19,20,28,29,30,31 \
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py >/tmp/daily.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:128},(_,i)=>({...fixture(i,925222),day:"synthetic",snap:i}))))' >/tmp/synthetic.json
node - <<'JS' >/tmp/stress.json
const {fixture}=require('./scripts/open_pocket_audit.cjs');
console.log(JSON.stringify(Array.from({length:48},(_,i)=>{
 const x={...fixture(i,915353),day:'stress',snap:i};
 if(i%3===0){
  x.s[0]='VERTICALS';x.s[6]=x.s[6].map((r,k)=>k<4?[r[0],[r[0][0],52]]:r);
 }else if(i%3===1){
  x.extended=true;x.ex=.55;x.side=i%2?1:-1;x.scenarioInfo.playerRollout=true;
 }else{
  x.s[5]='Cover 3 Sim Pressure';x.scenarioInfo.rush=6;x.s[7]=x.s[7].slice(0,5);
 }
 return x;
})));
JS
node scripts/short_zone_observed_flight_audit.cjs /tmp/daily.json /tmp/synthetic.json /tmp/stress.json
```

## Decision guardrails

Do not advance the prototype unless it helps the clean open target across
both Daily Five date groups without costing already-wide completions,
creating extra interceptions in already-tight or rollout/pressure
controls, or changing throws outside the specified scope. In particular,
do not average away bad interception swaps just because more passes
complete overall. Monitor both outcomes and forecasts; don't change
the catch cap or compensate with a generic interception penalty.

## Result: promising, not shippable

55 Daily Five browser-origin setups, 3,210 modeled throw choices;
128 independent synthetic setups, 7,200 choices; 48 depth, pressure and
rollout stress setups, 2,580 choices. All 8,751 out-of-scope choices
matched exactly, including 107 throws of 30+ air yards across the
browser/stress sets. These are separate fixtures, not repeated play by
actual users or real tracking data.

| Matched group | Choices | New / lost catches | New / removed picks |
| --- | ---: | ---: | ---: |
| Daily Five, clean/open short, reference dates | 336 | 32 / 2 | 2 / 3 |
| Daily Five, clean/open short, dates 28–31 | 175 | 13 / 1 | 1 / 2 |
| Daily Five, subset also wide at forecast arrival | 190 | 1 / 1 | 0 / 1 |
| Daily Five, already tight at release | 784 | 146 / 11 | 18 / 18 |
| Synthetic, clean/open short | 676 | 2 / 0 | 0 / 0 |
| Synthetic, already tight at release | 1,440 | 202 / 19 | 58 / 36 |
| Stress, eligible pressure or rollout | 401 | 21 / 2 | 5 / 5 |

For one fresh Cover 2 Quick Game lob, the window at the catch attempt
changed from 2.22 to 4.56 yards, converting a miss to a completion. But the
broad replacement also increased synthetic picks in an already-tight
window from 86 to 108. In rollout/pressure stress, two existing catches
turned into interceptions even though net interceptions were unchanged.
The wide-at-forecast-arrival loss was an actual placement miss, but no
existing catch should be discarded just because its counterpart was
off target. No production changes.

The useful signal is in passes that are open before release, not a case
for applying the model to every short throw. Test a narrower treatment
using only pre-outcome information, with pressure, rollout and tight
throws left alone. Require fresh scenarios and no newly created picks
or lost routine completions before any real gameplay change. Do not use
the realized destination, catch outcome, or post-outcome label to
choose which model resolves a throw.
