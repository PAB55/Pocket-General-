# Million-scenario curriculum

Run with Node.js from a repository checkout:

```sh
node scripts/million_scenario_training.cjs 1000000 training/million-checkpoint.json 20261215
```

The curriculum uses a stratified production-physics pilot (4 situations per context, each crossed with 11 offensive calls and 6 coverages), then a fast partially pooled statistical simulator using the committed 2026 NFL aggregates. Every training index generates a new seeded snap situation and up to three counterfactual outcomes. The number of scenarios is not a count of games or independent physics trajectories. Pilot outcomes are reused. Policies learn play calls, not 22 independent neural policies.

A checkpoint is written every 50,000 scenarios using an atomic rename. Restart the same command to resume. Engine, data and trainer source fingerprints prevent accidental cross-version resume. Keep the checkpoint outside Git or use an ignored local folder. Two frozen independent production-physics holdouts run at the end. Neither pass constitutes automatic live promotion.

For a smaller smoke test, use 10000 and a separate checkpoint. The physical pilot and holdouts are still run. The training script does not modify the playable game.
