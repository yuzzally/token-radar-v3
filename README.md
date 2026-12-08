# token-radar-v3

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/yuzzally/token-radar-v3/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/yuzzally/token-radar-v3/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

HARBINGER v3 is a token launch radar: it ranks the 198 pre-token protocols that pass the house's launch-candidate rule by expected value — a Huber size-curve value (category median mcap/TVL, shrunk toward the global median, times a robust size factor) stepped down by token odds from the peers' age record. Every term was kept only after passing held-out tests four ways (two walk-forwards, leave-one-out, 5-fold CV); growth and maturity were dropped because both made every held-out test worse. Each rank carries its 5th–95th percentile over 200 bootstrap refits, and every farm plan is costed to a net $/hour verdict. All 758 protocols are accounted for: 198 ranked, 144 set aside with reasons, 416 live-token.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=fsk7668w&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
