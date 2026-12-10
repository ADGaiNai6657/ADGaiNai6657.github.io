---
title: "顺序线性表的归并与去重"
description: "使用 Java 泛型顺序表，实现两组整数的排序、归并与去重。"
publishedAt: "2026-12-10"
category: computer-science
tags: ["数据结构","线性表","Java"]
---

[实验源代码仓库](https://github.com/ADGaiNai6657/linear-list-deduplication)

## 实验思路

输入两组整数 A、B，每组以 q 结束。目标是生成一个有序且不含重复元素的新线性表 C。

底层顺序表使用 Object 数组保存元素，通过 len 记录有效长度。泛型接口提供按下标读取、插入、删除、查找、清空和遍历输出。输入阶段先使用 ArrayList 收集数据，再排序并构造顺序表。

归并时使用 i、j 两个下标，每次取两个未消费元素中较小的一项，同时推进对应下标。一旦某一表耗尽，就继续消费另一表。因为候选元素按非降序出现，重复元素一定连续，只需要将候选值与 C 的末尾比较，不需要再次遍历 C。

两表长度分别为 m、n 时，排序时间为 O(m log m + n log n)，归并为 O(m+n)。插入 C 时永远在末尾，因此无需移动已有元素。额外空间为 O(m+n)。A、B 各限制为 100 个整数，C 的容量按两表长度之和分配。

## 编译和运行

使用 JDK 21，在仓库根目录执行：

```bash
javac -d out src/Main.java src/linearList/linearList.java
java -cp out Main
```

## 运行结果

本次使用 OpenJDK 21 的 JavaCompiler API 编译仓库原始两个 Java 文件并运行 Main，以下为实际测试。

输入 A：5 1 3 3 2 q；输入 B：6 3 2 6 4 q。

```text
plz cin the list A (type "q" to quit):
plz cin the list B (type "q" to quit):
List value of listC:
1 2 3 4 5 6
```

输入 A：q（空表）；输入 B：4 4 -1 2 q。

```text
plz cin the list A (type "q" to quit):
plz cin the list B (type "q" to quit):
List value of listC:
-1 2 4
```

第一组覆盖表内重复、表间重复和乱序输入；第二组验证空表、负数和重复元素。两组均得到预期的升序去重结果。

## 完整代码

以下保留仓库中所有实验源码及构建配置，未省略函数或修改实现。第三方依赖、IDE 配置、构建启动器及数据集不属于实验源码。

### module.yaml

```yaml
product: jvm/app

settings:
  jvm:
    mainClass: Main
```

### src/Main.java

```java
import java.util.ArrayList;
import java.util.Collections;
import java.util.Scanner;

import linearList.linearList;

import static linearList.linearList.MaxSize;

public class Main {
    public static void main(String[] args) {
        var cin = new Scanner(System.in);
        var tempA = new ArrayList<Integer>();
        var tempB = new ArrayList<Integer>();

        // 两组共用 cin，每组输入 q 后结束。
        System.out.println("plz cin the list A (type \"q\" to quit):");
        while (cin.hasNext()) {
            if (cin.hasNext("q")) {
                cin.next(); //使用next函数消费掉非法的token
                break;
            }
            if (!cin.hasNextInt()) {
                System.err.println("Invalid integer in list A: " + cin.next());
                System.exit(1);
            }
            if (tempA.size() >= MaxSize) {
                System.err.println("List A can contain at most " + MaxSize + " integers.");
                System.exit(1);
            }
            tempA.add(cin.nextInt());
        }

        Collections.sort(tempA);
        var listA = new linearList<Integer>(tempA.toArray(new Integer[0]), tempA.size());

        System.out.println("plz cin the list B (type \"q\" to quit):");
        while (cin.hasNext()) {
            if (cin.hasNext("q")) {
                cin.next();
                break;
            }
            if (!cin.hasNextInt()) {
                System.err.println("Invalid integer in list B: " + cin.next());
                System.exit(1);
            }
            if (tempB.size() >= MaxSize) {
                System.err.println("List B can contain at most " + MaxSize + " integers.");
                System.exit(1);
            }
            tempB.add(cin.nextInt());
        }

        Collections.sort(tempB);
        var listB = new linearList<Integer>(tempB.toArray(new Integer[0]), tempB.size());

        // 创建C，容量取两表长度之和。
        var listC = new linearList<Integer>(listA.length() + listB.length());

        // i与j分别指向listA与listB，先判断是否读完，再取当前较小值。
        int i = 0;
        int j = 0;
        while (i < listA.length() || j < listB.length()) {
            int temp;
            if (j == listB.length() || (i < listA.length() && listA.get(i) <= listB.get(j))) {  //当B消费完了 或 A、B都没消费完且A < B时,添加A
                temp = listA.get(i);
                i++;
            } else {    //否则,添加B
                temp = listB.get(j);
                j++;
            }

            // 按升序归并，只需要和listC的最后一项比较。
            if (listC.length() == 0 || listC.get(listC.length() - 1) != temp) {
                listC.insert(listC.length(), temp);
            }
        }

        // 打印listC
        System.out.println("List value of listC:\t");
        listC.display();
    }
}
```

### src/linearList/linearList.java

```java
//
// Created by ADGaiNai6657 on 2026/11/30.
//

package linearList;

import java.util.Objects;

public class linearList<DataType> {
    public static final int MaxSize = 100;

    public linearList() {
        this(MaxSize);
    }

    public linearList(int capacity) {
        if (capacity < 0) {
            throw new IllegalArgumentException("capacity must be nonnegative");
        }
        data = new Object[capacity];
    }

    public linearList(DataType[] a, final int len) {
        this();
        int maxLength = Math.min(a.length, data.length);
        if (len < 0 || len > maxLength) {
            throw new IllegalArgumentException("length must be between 0 and " + maxLength);
        }
        for (int i = 0; i < len; i++) {
            data[i] = a[i];
        }
        this.len = len;
    }

    public DataType remove(int index) {
        var temp = get(index);

        for (int i = index; i < len - 1; i++) {
            data[i] = data[i + 1];
        }

        len--;
        data[len] = null;

        return temp;
    }

    public int locate(DataType data) {
        for (int i = 0; i < len; i++) {
            if (Objects.equals(this.data[i], data)) {
                return i;
            }
        }

        return -1;
    }

    public void insert(int index, DataType data) {
        if (index < 0 || index > len) {
            throw new IllegalArgumentException("index out of range: " + index);
        }
        if (len == this.data.length) {
            throw new IllegalStateException("list is full (capacity " + this.data.length + ")");
        }

        for (int i = len - 1; i >= index; i--) {
            this.data[i + 1] = this.data[i];
        }

        this.data[index] = data;
        len++;
    }

    @SuppressWarnings("unchecked")
    public DataType get(int index) {
        Objects.checkIndex(index, len);
        return (DataType) data[index];
    }

    public int length() {
        return len;
    }

    public void empty() {
        for (int i = 0; i < len; i++) {
            data[i] = null;
        }
        len = 0;
    }

    public void display() {
        for (int i = 0; i < len; i++) {
            System.out.print(data[i] + " ");
        }
        System.out.println();
    }

    private final Object[] data;
    private int len = 0;
}
```
