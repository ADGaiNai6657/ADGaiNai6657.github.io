---
title: "论文阅读｜双模 CDC 如何用大块节省元数据"
description: "精读 FAST ’10 双模 CDC，解释按历史存在性切换块粒度，分析真实备份、源码归档和查询误判的代价。"
publishedAt: "2026-12-05"
kind: paper
tags: ["CDC", "双模分块", "数据去重"]
paper:
  title: "Bimodal Content Defined Chunking for Backup Streams"
  authors: ["Erik Kruus", "Cristian Ungureanu", "Cezary Dubnicki"]
  venue: "USENIX FAST ’10"
  sourceUrl: "https://www.usenix.org/conference/fast-10/bimodal-content-defined-chunking-backup-streams"
relatedExperiments: ["cdc-bimodal-backup-streams"]
---

备份中有许多连续的大段内容，每个版本只改动其中一小部分。全流使用小块能找回更多局部重复，但会增加块指纹、索引和文件配方。Kruus 等人问的是，在保持相近去重效果时，能否只在需要细粒度的地方切小块？ [FAST ’10 原文](https://www.usenix.org/conference/fast-10/bimodal-content-defined-chunking-backup-streams)

## 创新点：让存储索引参与选切点

传统 CDC 用输入内容决定切点。双模 CDC 还查询已存储的块，用新旧数据的交替位置决定粒度。连续相同的区段可以复用大块，连续新数据可以作为大块保存，交界附近再用小块挽回部分重复。这个判断依赖两个工作负载特征：相邻字节的重复状态有连续性，转折区域在整条流中占比较小。 [原文第 2 节](https://www.usenix.org/conference/fast-10/bimodal-content-defined-chunking-backup-streams)

- **拆分式（breaking-apart）**先切大块。从大块的存在性判断定位交界，用小块器重切局部。每个大块只需一次存在性查询。
- **合成式（amalgamation）**先切小块。在有限前瞻内，固定版用 $k$ 个小块组成大块，可变版还尝试不同组合长度。论文给出的每个大块查询上界分别是 $k$ 和 $k(k-1)$，后者为灵活的重对齐付出更多查询。

## 数据：为什么同样的 DER 下还能把块做大

主数据是四个月内为数百用户目录生成的 1.16 TB 完整 NetWare 备份。研究用摘要流记录小粒度切点、指纹和压缩估计，降低反复重切的 I/O。另有 GCC、GDB、Linux 与 Emacs 四组多版本源码归档。重复数据消除比（DER） 是原始输入字节除以最终存储的载荷字节，图中分开给出含 LZO 压缩估计与不压缩的结果。 [原文第 3.1–3.3 节](https://www.usenix.org/conference/fast-10/bimodal-content-defined-chunking-backup-streams)

在真实备份的图 5 中，以 DER 约 6.1 为比较目标，固定合成式的平均压缩块长可达约 16,100 B，基线曲线按同一 DER 插值得约 4,700 B，约为 3.4 倍。源码归档则更考验交界识别。以下是表 1 中基线与固定合成式 $k=8$ 的压缩后数据。

| 归档 | 版本数 | 基线 → 合成式平均存储块长（B） | 基线 → 合成式 DER |
| --- | ---: | ---: | ---: |
| GCC | 20 | 4,952 → 13,742 | 4.68 → 4.59 |
| GDB | 10 | 6,184 → 15,225 | 4.14 → 4.05 |
| Linux | 10 | 6,921 → 16,804 | 3.51 → 3.52 |
| Emacs | 10 | 7,525 → 17,265 | 3.23 → 2.95 |

在去重后载荷量相近时，平均块长增大意味着索引要跟踪的块更少。表中 Emacs 的 DER 同时下降，说明少存一些索引条目可能要多存一些载荷。图 7 把每块 800 B 元数据放进比较，这是用来观察开销敏感度的假设。部署时应把该值替换成实际索引、引用和冗余配置的字节。 [原文图 5、图 7 和表 1](https://www.usenix.org/conference/fast-10/bimodal-content-defined-chunking-backup-streams)

## 不足：错误的存在性回答会改变整段边界

查询器把新块误判成已存时，算法可能在错误的位置切换粒度。论文报告，固定合成式在约 2.5% 的假阳性下失去相对基线的收益。这个数字属于该论文的配置。真实备份的文件类型分布受隐私限制，源码归档中的编辑又更分散，因而很难只凭总体 DER 推断另一条备份流的表现。 [原文第 3 节](https://www.usenix.org/conference/fast-10/bimodal-content-defined-chunking-backup-streams)

## 可以怎样改进

1. **只精确核验会改变切分决策的候选。** 让 Bloom filter 快速排除不存在的块，对可能触发粒度切换的阳性再查内容索引。对比两级查询、纯过滤器和全精确索引三种方案，同时记录 DER、查询 P95、峰值内存和误判导致的边界变化。
2. **让回退策略随编辑密度和查询预算变化。** 在连续备份和高度分散的修改上测同一批版本。每轮记录去重后载荷、元数据、查询次数与恢复吞吐。在前瞻区超过预算或出现频繁切换时，尝试退回单粒度 CDC，再检验是否改善尾部延迟。 [对应实验](../cdc-bimodal-backup-streams/)
