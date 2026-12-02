# CI performance investigation

Measured first-to-last timestamped job logs, not queue times, on 2026-12-02. All jobs passed.

| Run | Web job | Install harness + Chromium | Remaining |
| --- | ---: | ---: | ---: |
| #213 (46905736628) | 294s | 189s | 105s |
| #217 (46907577389) | 154s | 48s | 106s |
| #219 (46909298441) | 339s | 243s | 96s |

#219 desktop/package 122s; test job 13s. Web log job 143560019491: npm install 7s; apt dependency setup 15:00:40–15:04:28, including 3m32s for 12.9 MB packages (60.7 kB/s), repeated Ign/retries on fonts-ipafont-gothic, fonts-unifont and fonts-wqy-zenhei from azure.archive.ubuntu.com, successful fallback archive.ubuntu.com. Chromium and headless shell downloads together ~8s. Web launch 15:04:36, actual shared suite 15:04:46–15:04:55 (~9s), post-job cleanup 15:06:06 (~72s after pass marker). The cause of shutdown delay is not yet established. The pass marker alone does not establish safe process exit.

Proposed separate CI optimization: split npm harness, OS dependencies, browser install and suite into timed steps; test a narrowly scoped official Ubuntu mirror change or required-library-only install after verifying dependencies; avoid caching system packages or globally skipping dependency checks without evidence. Browser caching may save a few seconds but will not solve the main apt bottleneck. Investigate pinned harness teardown and open handles/network timeouts before changing shutdown behavior; never force success on timeout. Preserve full desktop and web suites, pinned VS Code version and artifact generation. Compare multiple successful runs before claiming speedup. No CI behavior changed at this checkpoint.
