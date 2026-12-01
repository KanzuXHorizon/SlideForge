# Feedback routing in dense flowcharts

The renderer measures the horizontal span of each return or rank-skipping connector, including its label. It sorts those spans from left to right and places each span in the first lane with enough space. The slide reserves room for labels above the nodes. Node ordering still comes from Dagre, while the connector lane assignment follows an interval partitioning approach. [Princeton interval partitioning notes](https://www.cs.princeton.edu/~wayne/kleinberg-tardos/pdf/04GreedyAlgorithmsI.pdf#page=20)

## Benchmark and rating

| Check | Baseline `b4da0a1` | Updated |
| --- | ---: | ---: |
| Horizontal lanes for four overlapping feedback routes | 3 | 4 |
| Pairs of horizontal segments overlapping on the same lane | 1 | 0 |
| Lanes needed by two disjoint return routes | 2 | 1 |
| Native editable dashed segments in the PowerPoint fixture | 0 | 20 |

The eight-node fixture rates **4/5 for route readability** in an implementer visual review. Four Vietnamese labels remain readable and each is aligned with its own route. Shared endpoints can still converge on the same vertical stem. Extremely dense layouts may compress the distance between labels and need inspection before presenting.

## Evidence

- The geometry suite passed 35/35 and the format suite passed 5/5. The SVG and PPTX are generated from the same Studio revision under `artifacts/export-slice/feedback-flow`.
- The Studio SVG was rendered in Chromium at 1920×1080. PowerPoint 16.0 opened the PPTX and reported 20 editable line segments with dash styling. The shapes and the labels in both renders were inspected visually. PowerPoint render SHA-256 `617c87d476141624b31d9bd56de6226aec90fa0bc54122781d680c53073b59f0`.
