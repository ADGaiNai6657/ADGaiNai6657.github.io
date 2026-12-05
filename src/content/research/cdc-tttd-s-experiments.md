---
title: "TTTD-S 实验：块变长后再提高切点命中率"
description: "从 BSW 的单一断点规则出发，比较 TTTD 与 TTTD-S 的块长约束、切换策略和两组 Emacs 实测结果。"
publishedAt: "2026-12-05"
kind: experiment
tags: ["CDC", "TTTD-S", "内容定义分块"]
repositoryUrl: "https://github.com/ADGaiNai6657/TTTD-S_Experiments"
---

固定偏移切分遇到文件中部插入时，后续块会整体错位。内容定义分块用窗口内的字节来判断切点，插入点之后仍有机会重新对齐。这组 C++20 实验考察的是另一层问题：找到内容相关的切点之后，怎样限制太短和太长的块？

## 从一个断点条件到两套除数

三个程序都用 48 B 窗口和 `std::hash<string_view>`。BSW 每移动一个位置就检查哈希除以 1000 的余数是否为 999。两个相邻位置都命中时，可以切出 1 B 的块，长时间未命中也允许出现大块。 [实验参数与规则](https://github.com/ADGaiNai6657/TTTD-S_Experiments/blob/774161dcfb27d7a9f61ddfc03c90d1948c84eeff/README.md)

TTTD 从 460 B 开始搜索，命中主除数条件就立即切分，命中备用条件则记下候选位置。走到 2,800 B 仍无主断点时，优先回到最近的备用点，没有候选才在上限切分。TTTD-S 保持这一流程，在当前块超过 1,600 B 时把主、备用除数从 540/270 改为 270/135，使后续位置更容易命中。文件尾部仍可能留下小于 460 B 的残余块。

## 两种输入上都切出了更多块

| 输入 | 算法 | 端到端时间（秒） | 块数 | 平均块长（B） |
| --- | --- | ---: | ---: | ---: |
| Emacs 压缩包 | BSW | 1.41 | 180,472 | 996.06 |
| Emacs 压缩包 | TTTD | 1.32 | 181,746 | 989.08 |
| Emacs 压缩包 | TTTD-S | 1.22 | 185,848 | 967.25 |
| Emacs 展开源码 | BSW | 7.91 | 657,130 | 969.08 |
| Emacs 展开源码 | TTTD | 6.15 | 649,199 | 980.92 |
| Emacs 展开源码 | TTTD-S | 6.21 | 664,411 | 958.46 |

相比 TTTD，TTTD-S 的块数分别增加 2.26% 和 2.34%，平均块长分别减少 21.83 B 和 22.46 B。时间在压缩包上缩短 0.10 秒，在源码树上增加 0.06 秒。报告每个组合只测了一次，且计时包含读取与写报告，因此块长和块数的变化比耗时差更直接地反映这次参数切换的效果。 [总实验数据及统计口径](https://github.com/ADGaiNai6657/TTTD-S_Experiments/blob/774161dcfb27d7a9f61ddfc03c90d1948c84eeff/DOCS/CDC_%E6%80%BB%E5%AE%9E%E9%AA%8C%E6%95%B0%E6%8D%AE%E6%8A%A5%E5%91%8A_2026-07-23/CDC_%E6%80%BB%E5%AE%9E%E9%AA%8C%E6%95%B0%E6%8D%AE%E6%8A%A5%E5%91%8A.md)

## 从哪里复核

从三个算法程序的断点判定开始，再看 `SUMMARY.txt` 的块数和平均块长。汇总去掉了 0 B 尾块，保留真实的非零尾块。比较论文时还要核对哈希与文件筛选条件。Rabin 分支另有 BSW 和 TTTD 实现，表里的数据来自上述窗口哈希版本。 [源码与运行方式](https://github.com/ADGaiNai6657/TTTD-S_Experiments/tree/774161dcfb27d7a9f61ddfc03c90d1948c84eeff) · [Rabin 分支快照](https://github.com/ADGaiNai6657/TTTD-S_Experiments/tree/b38c2c93f6aabcfeb36c8a8a24794679b61f4e1a)

[原论文阅读笔记](../cdc-paper-tttd-s/)
