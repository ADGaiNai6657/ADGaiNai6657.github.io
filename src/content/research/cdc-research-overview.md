---
title: "CDC 科研项目总览：从内容分块到多节点去重"
description: "梳理 BSW、TTTD、双模 CDC、FastCDC、Finesse-Gear 和 IBNR-RD 的公开实现、实验结果与复现范围。"
publishedAt: "2026-12-05"
kind: note
tags: ["CDC", "内容定义分块", "数据去重", "差分压缩", "存储系统"]
draft: false
---

内容定义分块（Content-Defined Chunking，CDC）根据字节内容选择切点。面对不同版本的文件或备份流，我关注三个问题：分块边界会如何随局部编辑变化，怎样识别并减少重复或相似的数据，以及把这些步骤放进存储流程后如何计量成本。以下记录汇总公开仓库中的代码、实验报告和论文讲解材料。

## BSW、TTTD 与 TTTD-S

[TTTD-S 实验：块变长后再提高切点命中率](../cdc-tttd-s-experiments/) · [TTTD-S 论文阅读](../cdc-paper-tttd-s/)

`TTTD-S_Experiments` 用 C++20 实现三个分块器，在 Emacs 压缩包和解压源码树上比较耗时、块大小和块数。BSW 按窗口哈希命中切点。TTTD 增加最小和最大块长，并用主断点和备用断点控制边界。TTTD-S 在块长超过切换点后调整除数，提高后续断点的命中机会。主分支的三算法实验使用 `std::hash<string_view>`，Rabin 指纹分支另实现了 BSW 和 TTTD。 [主分支说明](https://github.com/ADGaiNai6657/TTTD-S_Experiments/blob/774161dcfb27d7a9f61ddfc03c90d1948c84eeff/README.md) · [Rabin 指纹分支](https://github.com/ADGaiNai6657/TTTD-S_Experiments/tree/b38c2c93f6aabcfeb36c8a8a24794679b61f4e1a)

公开报告中，TTTD 与 TTTD-S 在压缩包上的耗时分别为 1.32 秒和 1.22 秒，在源码树上分别为 6.15 秒和 6.21 秒。每个组合只运行一次，时间包含读取和报告写入，适合记录这次运行的差异。 [实验汇总](https://github.com/ADGaiNai6657/TTTD-S_Experiments/blob/774161dcfb27d7a9f61ddfc03c90d1948c84eeff/DOCS/CDC_%E6%80%BB%E5%AE%9E%E9%AA%8C%E6%95%B0%E6%8D%AE%E6%8A%A5%E5%91%8A_2026-07-23/CDC_%E6%80%BB%E5%AE%9E%E9%AA%8C%E6%95%B0%E6%8D%AE%E6%8A%A5%E5%91%8A.md)

## Bimodal CDC：在备份流中切换块粒度

[双模 CDC 实验：在备份流里何时切小块](../cdc-bimodal-backup-streams/) · [双模 CDC 论文阅读](../cdc-paper-bimodal/)

双模分块实验以 TTTD 和全局精确去重为基线。拆分式（breaking-apart）先扫描大块，只在重复区与新数据区交界处用小块器重切。合成式（chunk amalgamation）先切小块，再在局部前瞻中查询、合并或保留连续小块。两种实现各自位于实验分支。 [拆分式实现](https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams/tree/c06a25c68c74ea439ab3a6076e3cf96899e602de) · [固定聚合长度实现](https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams/tree/2fab360412a9dca42170f30f0d4a6a3b6ff35f2d)

可变聚合长度分支还比较了是否把曾出现但未单独发射的小块纳入存在性查询。在八份 32 MiB 合成备份的公开实验中，打开该选项后，报告中的去重压缩比（DER）相对提高约 1.0%–1.6%，同时查询量和块数上升。该结果对应这组数据、参数与查询规则。另有一个公开 HTML 演示仓库，用来讲解论文和实验。 [可变聚合长度实验](https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams/blob/91c92f4a79e1fd8ac8f945eb6ba0ca84f77f315f/docs/QueryNonEmittedSmalls-Experiment.md) · [演示材料](https://github.com/ADGaiNai6657/Bimodal-CDC-PPT/tree/a00b0c8908d443d4561e569592233d82fad6accf)

## FastCDC：Gear 指纹与分块基线

[FastCDC 实验：跳过最小块长后，怎样控制块长分布](../cdc-fastcdc-experiments/) · [FastCDC 论文阅读](../cdc-paper-fastcdc/)

FastCDC 的实验实现位于 `feature/chunk-store-dedup`。驱动可以选择 FastCDC、Gear、Rabin 或固定大小分块（FSC），分别统计纯分块吞吐和分块加去重的吞吐。ChunkStore 用 SHA-1 查找候选，再按长度和内容确认重复。Finesse 的公开来源记录固定了从这里复用的 GearHash、分块器和 ChunkStore 语义。一致性审查记录了初版 Rabin 除数和归一化切换点的问题，实验分支的复现报告说明了修正与重跑结果。 [实验源码](https://github.com/ADGaiNai6657/FastCDC/tree/be5816e8e2e8548738db3e7dd54aa323056df402) · [一致性审查](https://github.com/ADGaiNai6657/FastCDC/blob/be5816e8e2e8548738db3e7dd54aa323056df402/docs/PAPER_CONFORMANCE.md)

## Finesse-Gear 与 NTransform-Gear：分块后的相似检测

[Finesse-Gear 实验：特征算得快，Delta 就压得好吗](../cdc-finesse-gear/) · [Finesse 论文阅读](../cdc-paper-finesse/)

在 FastCDC 分块和精确去重后，Finesse 实验框架对同一输入比较 Finesse-Gear 与 NTransform-Gear 的超级特征（SF）计算，以及用 Xdelta 编码后的载荷大小。两个算法分别构建自己的编码池。实验只允许从 Raw 基块生成单层 Delta，编码载荷必须严格小于原块才保留。释放原文池后，程序逐块恢复并核对长度与 SHA-256。这两种实现使用 Gear 指纹，属于仓库记录的工程变体。 [项目说明](https://github.com/ADGaiNai6657/Finesse/blob/6275e2a761f610d374c99c1392fc172de1fe8504/README.md) · [恢复验收](https://github.com/ADGaiNai6657/Finesse/blob/6275e2a761f610d374c99c1392fc172de1fe8504/docs/16-delta-validation.md)

2026 年 11 月 24 日的公开单线程实验中，按四组输入分别比较，Finesse-Gear 的 SF 速度是 NTransform-Gear 的 2.98–3.39 倍。展开源码与未压缩 TAR 两组的 Delta 压缩比（DCR）分别低 16.77% 和 16.50%。这里的 DCR 是去重后唯一原文字节除以最终 Raw 与 Delta 载荷字节，未计元数据。速度和压缩效果分别比较，结论限于报告中记录的实现与工作负载。 [实验报告和逐轮数据](https://github.com/ADGaiNai6657/Finesse/blob/6275e2a761f610d374c99c1392fc172de1fe8504/result/instrumentation-20261124/report.md)

## IBNR-RD：多节点去重与恢复

[IBNR-RD 实验：先分桶路由，再做去重和恢复](../cdc-ibnr-rd/) · [IBNR-RD 论文阅读](../cdc-paper-ibnr-rd/)

IBNR-RD 将 FastCDC、IBNR 超级特征、分桶、Jump 路由、桶内精确去重和 xdelta3 编码接入同一条 C++20 实验管线，并逐文件校验恢复内容。磁盘存储分支提供跨轮追加及独立恢复，也公开了 Linux 5.10.1–5.10.10 的十份 TAR 替代工作负载实验。报告记录 31 个配置各运行五轮，共 155 次，全部通过恢复与独立复算。这里的多节点由程序模拟，实验范围以公开报告中的数据和配置为准。 [主分支说明](https://github.com/ADGaiNai6657/IBNR-RD/blob/9098564407e2cff9f854000e738afb49b32a2f5a/README.md) · [磁盘存储分支](https://github.com/ADGaiNai6657/IBNR-RD/tree/6a3feac82db537efd873189f0eae9ff9b105682f) · [替代实验报告](https://github.com/ADGaiNai6657/IBNR-RD/blob/6a3feac82db537efd873189f0eae9ff9b105682f/docs/paper-experiment-results.md)

## 如何读这些结果

分块实验主要看边界、块大小分布和切分耗时。精确去重关注重复字节，差分压缩则在去重后比较剩余载荷。比较不同项目的数值时，先对齐输入版本、块大小、计时区间和元数据口径。本文引用的是仓库已有记录，整理时未重跑这些实验。
