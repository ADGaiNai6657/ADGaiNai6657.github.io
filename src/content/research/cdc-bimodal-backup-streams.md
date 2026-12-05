---
title: "双模 CDC 实验：在备份流里何时切小块"
description: "对比拆分式和合成式双模分块，追踪可变长度聚合里一次额外的存在性查询如何改变去重压缩比。"
publishedAt: "2026-12-05"
kind: experiment
tags: ["CDC", "双模分块", "数据去重"]
repositoryUrl: "https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams"
---

备份里一段连续的新数据可以打包成大块，减少块索引和配方条目。到了新旧数据交界处，小块更容易保住仍可复用的短片段。双模分块实验关心的是如何找到这个交界，以及为此要付出多少查询。

## 两条路径从不同粒度开始

拆分式（breaking-apart）先用大块参数扫描，再查每个大块是否已经存在。重复区和新数据区交界附近由小块器重切，连续区间则继续使用大块。这个设计把主要存在性查询固定在大块上。 [拆分式设计与实现](https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams/blob/c06a25c68c74ea439ab3a6076e3cf96899e602de/docs/Breaking-Apart-Design.md)

合成式（chunk amalgamation）先得到小块，再前瞻一组相邻小块，决定发射小块还是把它们聚合起来。固定长度版本用固定的聚合规模，可变长度版本允许缩短聚合候选。两种版本都能从小块边界开始，查询的候选范围随聚合策略改变。 [固定长度实现](https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams/tree/2fab360412a9dca42170f30f0d4a6a3b6ff35f2d) · [可变长度实现](https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams/tree/91c92f4a79e1fd8ac8f945eb6ba0ca84f77f315f)

## 被大块包住的小块还能提供边界线索

设某个小块上轮出现过，当时随更大的聚合块一起发射。本轮单独查它时，主索引可能找不到同内容的独立条目。开启 `queryNonEmittedSmalls` 后，长度为 1 个小块的候选还会查跨文件保留的小块哈希集合。可以把这次命中理解成重新对齐聚合边界的线索，实际保存的块仍走原来的精确去重流程。 [开关实现与实验说明](https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams/blob/91c92f4a79e1fd8ac8f945eb6ba0ca84f77f315f/docs/QueryNonEmittedSmalls-Experiment.md)

报告使用八份 32 MiB 的集中变更合成备份。DER 为输入字节除以唯一存储字节，查询次数和发射块数是独立计数。

| 聚合规模 | DER 关闭 → 开启 | 查询次数 关闭 → 开启 | 发射块数 关闭 → 开启 |
| --- | ---: | ---: | ---: |
| 4 | 7.8882 → 7.9691 | 837,792 → 1,224,482 | 283,429 → 371,396 |
| 16 | 7.8155 → 7.9369 | 3,308,031 → 6,753,845 | 144,304 → 375,095 |

聚合规模为 16 时，唯一存储字节少了 525,095 B，查询次数增加 104.2%。因此读 DER 时，也要看操作次数和最终块数。表中的比较只改变存在性查询开关，适用范围是这一组合成输入和报告记录的参数。 [原始结果与复跑步骤](https://github.com/ADGaiNai6657/Bimodal_Content_Defined_Chunking_for_Backup_Streams/blob/91c92f4a79e1fd8ac8f945eb6ba0ca84f77f315f/docs/QueryNonEmittedSmalls-Experiment.md)

[原论文阅读笔记](../cdc-paper-bimodal/)
