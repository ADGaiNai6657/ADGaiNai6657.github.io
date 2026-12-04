---
title: "[测试] 技术阅读验收文章"
description: "用于检查公式、代码、目录、阅读时间及图片。"
publishedAt: "2026-11-28"
category: engineering
tags: [验收样本]
cover:
  image: ./reading-diagram.png
  alt: "[测试] 宽幅蓝灰色块封面"
---

这是技术阅读验收样本。以下公式和程序用于验证排版与交互。

## 数学公式

### 行内公式

用 $e^{i\pi}+1=0$ 验证行内公式与文字的对齐。

### 独立公式

$$
\sum_{k=1}^{n} k = \frac{n(n+1)}{2}
$$

### 多行公式

$$
\begin{aligned}
(a+b)^2 &= (a+b)(a+b) \\
        &= a^2 + 2ab + b^2
\end{aligned}
$$

### 矩阵与分段函数

$$
A = \begin{pmatrix} 1 & 0 \\ 2 & 3 \end{pmatrix}
$$

$$
f(x) =
\begin{cases}
-x & x < 0, \\
 x & x \ge 0.
\end{cases}
$$

### 宽公式

$$
M = \begin{bmatrix}
1001 & 1002 & 1003 & 1004 & 1005 & 1006 & 1007 & 1008 & 1009 & 1010 & 1011 & 1012 & 1013 & 1014
\end{bmatrix}
$$

行内宽度检查：$\left[1001,\;1002,\;1003,\;1004,\;1005,\;1006,\;1007,\;1008,\;1009,\;1010,\;1011,\;1012,\;1013,\;1014\right]$。

## 代码示例

### C++

```cpp title="sum.cpp" {2}
#include <iostream>
int main() {
    std::cout << (2 + 3) << '\n';
}
```

### Java

```java title="Sum.java" {2}
class Sum {
    static int add(int a, int b) {
        return a + b;
    }
}
```

### Python

```python title="sum.py" {2}
def add(a: int, b: int) -> int:
    return a + b

print(add(2, 3))
```

### TypeScript

```ts title="sum.ts" {2}
export function add(a: number, b: number): number {
  return a + b;
}

const veryLongDisplayLine = "0123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789";
```

### 终端与纯文本

```sh title="example.sh" {2}
# Keep this comment when copying.
printf '%s\n' "reading check"
```

```text title="reading.txt" {1}
Plain text without syntax tokens.
```

## 图片与表格

![用于检查窄屏缩放的蓝灰色块](./reading-diagram.png)

| 标记 | 用途 |
| --- | --- |
| Markdown / MDX | 构建管线输入 |
| HTML / MathML | 公式展示与辅助技术 |

## 锚点复核

### 同名小节

用于检查第一个同名标题的锚点。

### 同名小节

用于检查第二个同名标题的锚点。
