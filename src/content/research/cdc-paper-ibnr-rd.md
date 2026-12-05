---
title: "论文阅读｜IBNR-RD 如何在写入前把相似块放到一起"
description: "解读 IBNR-RD 的相邻子块特征与入站分桶路由，分析单节点压缩收益、多节点模拟及进一步验证。"
publishedAt: "2026-12-05"
kind: paper
tags: ["CDC", "IBNR-RD", "多节点去重", "差分压缩"]
paper:
  title: "IBNR-RD: Intra-Block Neighborhood Relationship-Based Resemblance Detection for High-Performance Multi-Node Post-Deduplication"
  authors: ["Dewen Zeng", "Wenlong Tian", "Tingting He", "Ruixuan Li", "Xuming Ye", "Zhiyong Xu"]
  venue: "IEEE Transactions on Cloud Computing"
  sourceUrl: "https://ieeexplore.ieee.org/document/10787217"
relatedExperiments: ["cdc-ibnr-rd"]
---

多节点系统做差分压缩时，找到相似块还不够。如果两块落在不同节点，读取基块会产生额外传输，事后移动整个文件集也可能带来重写。IBNR-RD 同时改了两处：用相邻子块构造相似特征，并在摄入时决定块的归属。 [IEEE 论文第 III 节](https://ieeexplore.ieee.org/document/10787217)

## 创新点：相邻子块共享信息，按桶完成路由

按原文算法 1，先用一次 Gear 扫描取各固定长度子块的最大指纹，再用相邻两个最大值中的较大者生成一个超级特征（SF）。例如四个子块最大值是 2、9、1、7，三个 SF 就是 9、9、7。论文以任意一个 SF 相同作为相似候选条件。这省去了 N-transform 的多组线性变换和 Finesse 的额外分组排序。算法 1 的循环给出 $N-1$ 个结果，附近正文有一处写成 $N-2$，这里沿用伪代码。

摄入流程先用 SF 匹配存储桶，再把桶号交给 Jump Consistent Hash，得到负责的节点。候选搜索和差分编码在桶内完成。粒度小于按文件集迁移的方案，新块进来时已经有了归属。论文还在同一分桶框架中替换为 Finesse 特征，用来观察路由与索引范围本身的影响。 [原文第 III-B、III-C 和 IV-D 节](https://ieeexplore.ieee.org/document/10787217)

## 数据和改进：SQL 的增益能否在其他负载出现

原文选用 SQL、LNX、DMG、SOF、CPU 和 Wiki 六组真实工作负载，并比较 4–64 KB 的块长。除 CPU 外，其余数据规模约受限于 20 GB，DeepSketch 对照只覆盖 4 KB。论文把 SQL 描述为改动更常集中在文件尾部，把 LNX 描述为改动较分散。Wiki 用来观察低相似输入下仍会不会错误地给出候选。 [原文第 IV-A 节和表 I](https://ieeexplore.ieee.org/document/10787217)

表 I 的 DRR 反映输入整体的缩减，DCR 只看精确去重后差分阶段的压缩。以下选取表 I 中 8 KB、单节点的 DCR。同一列中，1.00 表示按原表精度几乎没有额外缩减。

| 工作负载 | Finesse | Odess | IBNR |
| --- | ---: | ---: | ---: |
| SQL | 1.05 | 1.07 | 6.30 |
| LNX | 1.56 | 2.04 | 3.13 |
| DMG | 1.33 | 1.47 | 3.12 |
| SOF | 1.00 | 1.01 | 2.49 |
| CPU | 1.00 | 1.00 | 1.52 |
| Wiki | 1.00 | 1.00 | 1.00 |

SQL 上 IBNR 的 DCR 是 Finesse 的 6 倍，LNX 大约是 2 倍，Wiki 持平。多节点部分，论文图 6 报告在 SQL、256 KB 的特定设定下，IBNR 的聚类内存约为 Dell 的 19%。图 7 则比较 64 KB 配置下的写入量。两项测量分别反映聚类索引和存储写入，不能合并成一个端到端加速倍数。 [原文表 I、图 6–7](https://ieeexplore.ieee.org/document/10787217)

## 不足：同机模拟看不到真实集群的成本

论文用同一台服务器的 20 个子用户模拟多节点。评估可比较桶索引和不同方案产生的写入，但无法验证真实网络拥塞、节点故障或扩容期间的负载变化。Jump 哈希分散的是桶号，如果少数桶积累了大量字节或请求，节点之间仍可能失衡。固定子块也可能被插入删除扰动，两个相邻窗口共用一个最大特征还可能产生大候选桶。 [原文第 III–IV 节](https://ieeexplore.ieee.org/document/10787217)

在仓库使用的 Linux TAR 替代工作负载上，8 KiB 单节点的 Odess DCR 略高于 IBNR，排序与原表 LNX 不同。输入版本、分块细节与实现配置一起变化，现有证据无法把这次差异归因到某一个因素。 [对应实验](../cdc-ibnr-rd/)

## 可以怎样改进

1. **分开评估特征和路由。** 固定切点、输入顺序、xdelta3 和候选预算，分别替换 Gear 与 Rabin、相邻最大值与原分组、全局索引与分桶索引。对低相似组与插入删除组统计候选召回、无收益编码次数、峰值内存和 DCR。
2. **用真实节点验证热点和重配置。** 记录每节点字节、每桶大小、跨节点传输量、恢复耗时、P95/P99 写入延迟。在负载倾斜和增减节点时，比较原始 Jump 路由、按容量加权的映射与热点桶拆分。若拆桶，必须把跨桶查找和迁移的额外成本计入结果。
