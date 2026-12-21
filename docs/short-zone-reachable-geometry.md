# Receiver leverage until a reachable ball intercept

Geometry-only follow-up to the rejected [short-zone possession
setup](short-zone-outer-validation.md). Freeze the rule before running
the new cohorts. No contact, tip, interception, throw execution, RNG,
or catch routine changed. Test only modeled, unextended, clean-pocket
non-man touch/lob throws of 0–18 intended air yards, with at least
3 yards at release and existing 2.5-yard pocket clearance. Do not
apply to deep specialists or underneath specialty responsibilities.
The scope uses pre-outcome throw data; the defender's assignment
does not use the intended receiver identity.

Once the existing reaction delay expires, maintain the nominal
relative offset to the nearest eligible release-time route. Obtain
that offset at the same delayed time from the unchanged route
timeline; place it against the route's delayed observed actual
position and extrapolate the observed route velocity up to the
current next step. Lock the route at release to avoid a closest-target
switch every frame. This nearest-route landmark is a proxy, not a
new coaching or roster assignment model.

Independently recover horizontal flight velocity and vertical velocity
from two delayed ball samples. Solve the known ballistic curve for the
existing 3.05–0.35-yard descending catch-height range. Search the existing
60 Hz step grid within that range for the earliest in-bounds point the
defender can reach: integrate its current velocity projected onto
that direction under the existing turn acceleration and speed cap,
plus the existing 1.05-yard coverage-player contact reach. Hold the
route-relative landmark when no such point exists. There is no lookup
of the planned ball endpoint or actual result to choose a break.
An acceleration-bound intercept can still fail when heading and exact
integrated turns matter; this is a test of a mechanism, not a promise.

The audit checks the original instrumented worker against untouched
outcomes, exact parity outside eligible choices, identical release and
throw quality in both arms, and identical pick/tip odds **and outcome**
at matched physical contacts. Summaries count leverage and break
decisions separately from results. Reject promotion if it costs a
wide routine catch, creates a cheap pick, or loses a strongly
established on-angle baseline pick; inspect gross outcome swaps even
if aggregate outcomes improve. Strong setup uses the prior audit's
pre-contact geometry diagnostic, not an eligibility condition.

Reproduce (V6.99.38 asset checkout must contain both exact index and worker):
```sh
AUDIT_ASSET_ROOT=/path/to/V6.99.38 AUDIT_SETTLE_ASSETS=1 \
AUDIT_DAYS="$(python - <<'PY'
import datetime
print(','.join((datetime.date(2027,2,8)+datetime.timedelta(i)).isoformat() for i in range(14)))
PY
)" CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py >/tmp/geometry.json
node scripts/short_zone_reachable_geometry.cjs /tmp/geometry.json
```

The independent synthetic stress cohort uses 120 states and seed 862739,
with the same five-way ordinary/deep/rollout/pressure/ordinary fixture recipe
as the outer test. These are simulator inputs, not real-play NFL evidence.

## Fresh result: reject and stop this prototype

The Feb 8–21 capture produced 70 distinct Daily Five browser states and
4,140 choices. All 3,559 excluded choices matched exactly. The
independent synthetic stress cohort had 6,570 choices, 6,126 excluded
exact; no outcomes changed on its 444 eligible choices.

| Movement metric, actual flight | Browser origin | Synthetic stress |
| --- | ---: | ---: |
| Eligible choices | 581 | 444 |
| Choices exercising an underneath command | 514 | 216 |
| Exercising choices with no feasible break | 244 | 180 |
| Leverage holds / projected intercept steps | 19,318 / 10,855 | 10,049 / 1,593 |
| Paired direct attempts | 526 | 429 |
| Mean arrival separation change among paired attempts | +0.85 yd | +0.05 yd |
| Contacts matched on measured geometry, same odds and draw result | 22 | 79 |

In the browser cohort the projected intercept point led the ball by
0.41 s and had 0.46 yd of mean calculated reach margin on break steps.
These are projected movement diagnostics, not actual reach receipts.
Increasing mean arrival separation did not protect individual outcomes:
43 new catches and 18 lost (net +25) came with **18 newly created
interceptions**, seven replacing existing catches, and one removed
baseline interception. Fifteen new picks replaced no recorded
defensive contact in baseline; two changed a same-defender contact
and one changed the contact defender. Ten were above 2.80 yards
at contact and six had at least 0.95 yards of body-to-ball distance.
None satisfied the prior strong-on-angle diagnostic proxy. That
observation is not a verdict that each new pick was impossible.
One of nine positive-setup baseline interceptions was removed;
there were no strong-setup baseline interceptions in this cohort
to establish retention.

The three lost wide throws were accurate and had recorded baseline
separations of 5.57, 6.05, and 5.23 yd at arrival. They all came from
the Feb 20 Shallow vs Cover 6 state (clustered counterfactuals, not
three independent game reps). All gained an earlier underneath
contact before the nominal receiver attempt: two tips and one pick.
The lost wide lob pick occurred at ball height 3.02 yd. The
pursuit had treated that high first contact as a feasible target;
the unchanged resolver then gave a possession chance.

A reach-envelope upper bound is insufficient to tell when a real
zone defender should abandon receiver leverage. It can leave more
room at arrival while increasing the interception exposure earlier
in the lane. Do not tune the capture window, late momentum, or
contact reach against these examples. Stop this candidate unless
independent evidence can distinguish real commitment and catching
posture from mere positional reach. No live gameplay files changed.
