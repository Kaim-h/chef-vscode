# CI performance investigation

Measured first-to-last timestamped job logs, not queue times, on 2026-12-02. All jobs passed.

| Run | Web job | Install harness + Chromium | Remaining |
| --- | ---: | ---: | ---: |
| #213 (46905736628) | 294s | 189s | 105s |
| #217 (46907577389) | 154s | 48s | 106s |
| #219 (46909298441) | 339s | 243s | 96s |

#219 desktop/package 122s; test job 13s. Web log job 143560019491: npm install 7s; apt dependency setup 15:00:40–15:04:28, including 3m32s for 12.9 MB packages (60.7 kB/s), repeated Ign/retries on fonts-ipafont-gothic, fonts-unifont and fonts-wqy-zenhei from azure.archive.ubuntu.com, successful fallback archive.ubuntu.com. Chromium and headless shell downloads together ~8s. Web launch 15:04:36, actual shared suite 15:04:46–15:04:55 (~9s), post-job cleanup 15:06:06 (~72s after pass marker). The cause of shutdown delay is not yet established. The pass marker alone does not establish safe process exit.

Proposed separate CI optimization: split npm harness, OS dependencies, browser install and suite into timed steps; test a narrowly scoped official Ubuntu mirror change or required-library-only install after verifying dependencies; avoid caching system packages or globally skipping dependency checks without evidence. Browser caching may save a few seconds but will not solve the main apt bottleneck. Investigate pinned harness teardown and open handles/network timeouts before changing shutdown behavior; never force success on timeout. Preserve full desktop and web suites, pinned VS Code version and artifact generation. Compare multiple successful runs before claiming speedup. No CI behavior changed at this checkpoint.

## Debugger integration timeout — CI #242

Run 46928430892, head 12fa8ef: strict types and unit tests passed (~14 s). Desktop job 143629889909 and web job 143629890060 cancelled at the 15-minute job limit. Desktop logged the previous shared provider suite pass at 16:46:50 UTC, web at 16:50:06 UTC; neither logged the native debugger suite pass. This is separate from the earlier apt/font download and teardown latency. The username migration did not prevent the existing checks from passing.

Code review identified an unbounded await of chef.debugRecipe/startDebugging before the first bounded stopped-event wait. VS Code's default pre-debug saving can prompt for untitled dirty editors; this is a plausible cause, not yet confirmed by a captured dialog. Fix d3d7764 passes suppressSaveBeforeStart to startDebugging for the explicit Chef debug command; no global user setting changes. Test change 0fd777b bounds launch, DAP requests, relevant editor/run operations and cleanup to 20 s per operation, logs each stage and recent protocol traffic on timeout. Keep all assertions and host coverage. Fresh CI is required to establish whether the fix resolves the hang; do not increase job deadlines to hide it. The original apt and harness shutdown investigation remains outstanding.

## PR #15 — measured baseline and headless download experiment (2026-12-03)

[CI #252](https://github.com/thebentnib/chef-vscode/actions/runs/47129585579) succeeded for head `8b6f623b9543e801e43ec1a82a5d2e5a3ac728d5`. First-to-last job log timestamps: test 13.1s, desktop/package 96.0s, web 143.1s. In web job 144335305738 the combined harness and Chromium installation took 47.3s (npm ~4s; apt package download 25s, 21.5 MB; browser downloads ~8s). The provider/native debugger pass marker at 14:42:50.460 preceded post-job cleanup at 14:44:00.567 by 70.1s. Desktop/package job 144335305064 spent ~41s after the first smoke pass capturing the theme previews; retain that output and all smoke checks. These are log intervals, not queue-inclusive times.

Reviewed [the pinned test-web v0.0.62 browser launcher](https://github.com/microsoft/vscode-test-web/blob/v0.0.62/src/server/index.ts): it passes headless, args and devtools to Playwright's launch method without specifying a browser channel. The workflow explicitly requests headless Chromium. [Playwright's browser documentation](https://playwright.dev/docs/browsers#chromium-headless-shell) supports installing only the headless shell in this configuration. Split harness install, OS dependencies and browser download into distinct steps, report resolved Playwright version, and install only the Chromium headless shell. No system dependencies, test assertions, screenshots, pinned VS Code builds, package checks or timeouts removed. No apt mirror override or caching experiment yet; the variable apt downloads remain a possible target. The 70s teardown delay remains unexplained; the upstream launcher awaits browser close and closes the server, and the timing alone does not identify the slow operation. Do not force a successful process exit based on a pass message.

Fresh CI and multiple comparable successful runs are needed before declaring a measured speedup. If headless-only installation fails, restore the full Chromium download while retaining the separately timed stages.

## Headless experiment verification — CI #253

[CI #253](https://github.com/thebentnib/chef-vscode/actions/runs/47134355533) passed all three jobs at `6dfa574d00c30ff77389ca3b9cd92857b7a0e47f`. First-to-last log intervals (rounded): test 14s, desktop/package 92s, web 157s. Web job 144352276746 resolved Playwright 1.65.2; harness install ~5s, system dependencies ~39s, headless shell and FFmpeg ~4s. The full headed Chromium download was omitted. The provider pass marker preceded cleanup by ~66s. Compared with #252 (13s/96s/143s), no overall web speedup has been demonstrated. The smaller download and separated measurements are verified. Further mirror/teardown optimization is deferred, with full coverage retained.
