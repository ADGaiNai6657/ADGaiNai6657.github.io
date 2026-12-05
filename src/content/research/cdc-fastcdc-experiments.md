---
title: "FastCDC 实验：跳过最小块长后，怎样控制块长分布"
description: "从 Gear 更新与双掩码解释实验分支的切点选择，并用本地数据说明归一化切换点如何影响对照结果。"
publishedAt: "2026-12-05"
kind: experiment
tags: ["CDC", "FastCDC", "GearHash", "数据去重"]
repositoryUrl: "https://github.com/ADGaiNai6657/FastCDC"
---

FastCDC 要降低的是逐字节寻找切点的成本。把最小块长以前的位置跳过，切点检查会变少，不过块长也更容易向较大值偏移。这份实验实现把扫描成本、块长分布和去重率放在同一组对照中。 [USENIX ATC ’16 原论文](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia)

## 块内位置决定使用哪张掩码

Gear 每次将当前状态左移一位，再加上当前字节对应的查表值。分块器从最小块长开始扫描，掩码覆盖的位全为零时接受切点，到最大块长仍未命中就强制切分。启用归一化后，切换点前的掩码要求更多位为零，压低过早切分的机会，切换点后的掩码要求更少，增加结束长块的机会。 [分块器实现](https://github.com/ADGaiNai6657/FastCDC/blob/be5816e8e2e8548738db3e7dd54aa323056df402/src/BreakingApart/BreakingApart.cpp)

如果扫描从 8 KiB 才开始，掩码也在 8 KiB 切换，前段掩码就没有任何机会生效。实验分支把启用归一化时的切换点设为 `max(expectedSize, minSize + expectedSize / 2)`。期望块长和最小块长同为 8 KiB 时，切换点因此变成 12 KiB。报告里的未压缩 Emacs TAR 在这次修正前后，平均块长从 10,420 B 变成 14,015 B。 [复现报告第 9.1 节](https://github.com/ADGaiNai6657/FastCDC/blob/be5816e8e2e8548738db3e7dd54aa323056df402/paper/REPRODUCTION.md)

## 分块速度和去重收益各有口径

同一个实验驱动可以运行 FastCDC、Gear、Rabin 和固定大小分块。切点产生后，ChunkStore 用 SHA-1 找候选，再核对长度与字节内容。比较吞吐时，纯分块计时反映切点搜索，分块加去重计时还覆盖候选查找和存储逻辑。报告的去重率是输入中被精确去重消除的字节比例。 [实验驱动](https://github.com/ADGaiNai6657/FastCDC/blob/be5816e8e2e8548738db3e7dd54aa323056df402/src/main.cpp) · [实验报告](https://github.com/ADGaiNai6657/FastCDC/blob/be5816e8e2e8548738db3e7dd54aa323056df402/paper/REPRODUCTION.md)

本地未压缩 Emacs TAR 的 FastCDC 去重率在 4、8、16 KiB 期望块长下分别为 33.40%、27.21%、20.77%。这些值描述同一替代工作负载下的参数变化。报告使用本地数据和 Gear 表，部分论文基线及硬件计数未覆盖。复核时还要区分一致性审查记录的修正前状态和复现报告列出的修正后结果。 [配置和结果表](https://github.com/ADGaiNai6657/FastCDC/blob/be5816e8e2e8548738db3e7dd54aa323056df402/paper/REPRODUCTION.md) · [一致性审查](https://github.com/ADGaiNai6657/FastCDC/blob/be5816e8e2e8548738db3e7dd54aa323056df402/docs/PAPER_CONFORMANCE.md)

[原论文阅读笔记](../cdc-paper-fastcdc/)
