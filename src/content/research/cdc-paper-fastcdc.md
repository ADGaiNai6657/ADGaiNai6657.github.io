---
title: "论文阅读｜FastCDC 怎样同时减少扫描和保住去重率"
description: "解读 ATC ’16 FastCDC 的掩码、最小块长跳过与归一化，结合七组数据讨论吞吐、去重率和块数的取舍。"
publishedAt: "2026-12-05"
kind: paper
tags: ["CDC", "FastCDC", "GearHash", "数据去重"]
paper:
  title: "FastCDC: A Fast and Efficient Content-Defined Chunking Approach for Data Deduplication"
  authors: ["Wen Xia", "Yukun Zhou", "Hong Jiang", "Dan Feng", "Yu Hua", "Yuchong Hu", "Yucheng Zhang", "Qing Liu"]
  venue: "USENIX ATC ’16"
  sourceUrl: "https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia"
relatedExperiments: ["cdc-fastcdc-experiments"]
---

逐字节滚动指纹既要更新状态，又要检查能否切分。FastCDC 针对的是这段热循环。它先降低一次切点判断的成本，再减少需要处理的字节，最后用块长归一化把过度偏向长块的分布拉回来。 [ATC ’16 原文第 4 节](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia)

## 创新点：更便宜的判断、更短的扫描和双掩码

1. **优化 Gear 判定。** 用移位和查表加法滚动指纹，再用位掩码测试。论文通过布置参与判定的位，使切点仍受足够多的近期字节影响。有效置位数对命中频率起主要作用，最低有效位的位置还影响历史字节能保留多久。
2. **跳过最小块长前的扫描。** 候选块未达到最小块长时不会被接受。FastCDC 直接从该位置开始计算，把前面本来会被否决的判定省去。跳得更远通常会减少扫描，也会漏掉更多本可以在较细边界上重新对齐的机会。
3. **在目标长度前后换掩码。** 论文算法 1 的示例设最小块长 2 KB、切换点 8 KB、最大块长 64 KB。切换点前用 15 个有效位，后面用 11 个，关闭归一化时用 13 个。把状态近似看作均匀随机时，后段相对前段的单次命中概率约为 $2^{15-11}=16$ 倍。实际命中率还取决于数据内容。 [原文图 7–9 和算法 1](https://www.usenix.org/system/files/conference/atc16/atc16-paper-xia.pdf)

## 数据：归一化与最小块长得一起读

论文表 2 有七种负载。TAR 是 19 GB 的开源归档，LNX 是 105 GB 的 Linux 版本，WEB 是 36 GB 的站点快照，VMA 和 VMB 是 117 GB 与 1.9 TB 的虚拟机镜像或备份，RDB 是 1.1 TB 的 Redis 备份，SYN 是 1.4 TB 的合成备份。去重率是精确去重消除的字节占输入的比例。下表选用表 4 和表 5 中两组差异明显的工作负载。

| 方案 | TAR 去重率 | TAR 平均块长（B） | LNX 去重率 | LNX 平均块长（B） |
| --- | ---: | ---: | ---: | ---: |
| Rabin，最小 2 KB | 47.58% | 11,873 | 97.25% | 5,978 |
| FastCDC，最小 2 KB | 47.64% | 12,192 | 97.26% | 5,969 |
| FastCDC + NC，最小 4 KB | 50.19% | 10,347 | 97.35% | 6,288 |
| FastCDC + NC，最小 8 KB | 47.18% | 14,076 | 97.10% | 7,585 |

把启用归一化的最小块长由 4 KB 增到 8 KB，TAR 的平均块长上升，去重率下降 3.01 个百分点。LNX 的去重率只下降 0.25 个百分点，且它有许多短文件，实际平均块长可以低于设定的最小值。图 13 中，最小 8 KB 的完整方案切分速度约为 Rabin 的 10 倍，也约为最小 2 KB FastCDC 的两倍。摘要里的约 3 倍针对 Gear 和 AE 基线。这里的加速测的是切分，读盘、去重索引、元数据和恢复还要另外计时。 [原文摘要、表 4–6 和图 13](https://www.usenix.org/system/files/conference/atc16/atc16-paper-xia.pdf)

## 不足：最佳配置随负载改变

归一化太强会把长度压向固定块长。对局部插入删除，后续切点越依赖接近固定的距离，就越容易错失重新对齐的机会。论文在给定工作负载和两台 Intel 处理器上比较参数。较高的切分速度和较少的块数对系统有利，但表中去重率并不能直接推导写入或恢复吞吐。 [原文第 5.3–5.5 节](https://www.usenix.org/system/files/conference/atc16/atc16-paper-xia.pdf)

## 可以怎样改进

1. **按实际目标调最小块长和归一化等级。** 在固定输入、比较同等平均块长的条件下，扫描最小值、切换点和掩码强度。用等长替换、插入删除以及低熵输入检查重对齐距离，并报告吞吐、块数、最大值触发率和唯一字节。
2. **把同一组边界放进真实去重流程。** 固定存储后端，在不同处理器和冷热缓存下分开计量 CPU 周期、索引 I/O、存储字节和恢复尾延迟。这能判断切分阶段省下的时间有没有在系统中兑现。 [对应实验](../cdc-fastcdc-experiments/)
