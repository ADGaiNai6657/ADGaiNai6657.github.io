---
title: "Finesse-Gear 实验：特征算得快，Delta 就压得好吗"
description: "在同一份 FastCDC 去重输入上，比较 Finesse-Gear 和 NTransform-Gear 的超级特征速度、候选覆盖与最终载荷。"
publishedAt: "2026-12-05"
kind: experiment
tags: ["CDC", "Finesse", "超级特征", "差分压缩"]
repositoryUrl: "https://github.com/ADGaiNai6657/Finesse"
---

一个块和旧块只差几行时，精确去重会把它当成新的唯一块。差分压缩（Delta）可以用旧块加上差异记录来表示它，但首先要找到合适的旧块。这个实验先固定 FastCDC 的切点和精确去重结果，再比较两种找相似块的方法。

## 两种超级特征从哪里来

实验按文件运行 FastCDC，期望块长 8 KiB，最小 2 KiB，最大 64 KiB，关闭归一化。精确去重后，Finesse-Gear 把块分成 12 个子区间，在一次 Gear 扫描中取各段的最大指纹，再按组内排序组合三个超级特征（SF）。NTransform-Gear 则对滚动指纹应用 12 个固定线性变换，取各自最大值后分组三个 SF。SF 相同的块进入相似候选查找。 [实验配置与特征规则](https://github.com/ADGaiNai6657/Finesse/blob/6275e2a761f610d374c99c1392fc172de1fe8504/docs/07-decisions.md)

两个算法各建一份编码池。候选基块必须是原样保存的 Raw 块，以此限制 Delta 深度为 1。Xdelta 的载荷严格小于目标块才保留，编码后立即解码核验。原文池释放后，程序再按文件配方逐块恢复并核对摘要。完整、有序覆盖源文件时，还会验证整文件。 [编码与恢复验收](https://github.com/ADGaiNai6657/Finesse/blob/6275e2a761f610d374c99c1392fc172de1fe8504/docs/16-delta-validation.md)

## 候选覆盖影响最终载荷

2026 年 11 月 24 日的 Apple M5 单线程测量中，Finesse-Gear 在四组输入上的 SF 速度为 NTransform-Gear 的 2.98–3.39 倍。内存管线吞吐提升到 1.13–1.43 倍，计时包括读入、分块、去重和编码池构建。释放原文后的恢复遍历单独计时。 [测量区间与五轮读数](https://github.com/ADGaiNai6657/Finesse/blob/6275e2a761f610d374c99c1392fc172de1fe8504/result/instrumentation-20261124/report.md)

| 输入 | NTransform-Gear 接受的 Delta | Finesse-Gear 接受的 Delta | DCR：NTransform → Finesse |
| --- | ---: | ---: | ---: |
| Emacs 展开源码 | 19,054 | 12,424 | 1.6533 → 1.3760 |
| 未压缩 Emacs TAR | 14,013 | 8,597 | 1.5439 → 1.2892 |
| 合成备份 | 297 | 140 | 1.1353 → 1.0813 |

DCR 用精确去重后的唯一原始字节除以最终 Raw 和 Delta 载荷，元数据另计。在展开源码组，Finesse-Gear 命中候选的剩余比例是 1.63%，低于 NTransform-Gear 的 3.65%，但接受 Delta 的块少了 6,630 个，最后留下的总载荷更大。读取结果时应同时看匹配数量、匹配块的节省比例和全量 DCR。以上数据来自 Gear、内存基块和单层 Delta 的工程变体。 [压缩质量、原始数据与论文对照](https://github.com/ADGaiNai6657/Finesse/blob/6275e2a761f610d374c99c1392fc172de1fe8504/result/instrumentation-20261124/report.md)

[原论文阅读笔记](../cdc-paper-finesse/)
