---
title: "用递归回溯实现 SDL2 迷宫自动寻路"
description: "在 C++ 和 SDL2 迷宫中保留方向键操作，用递归深度优先搜索演示自动寻路、回退与退出。"
publishedAt: "2026-12-17"
category: computer-science
tags: ["深度优先搜索", "递归回溯", "C++", "SDL2"]
---

[实验源代码仓库](https://github.com/ADGaiNai6657/SDL_Maze/tree/8d3c36218f385e411f40dd199324ceb0ae3b03f6)

## 实验思路

本实验在原有的方向键走迷宫功能上增加了自动寻路。迷宫使用一个 37×37 的数组保存地形，`0` 表示通道，`1` 表示墙。入口是第 0 行第 5 列，出口是第 31 行第 36 列，行列从 0 开始计数。每个格子占 20×20 像素，绘制时用列号计算屏幕横坐标，用行号计算纵坐标。

1. 按方向键时先判断目标格是否越界或撞墙，再更新小人的位置。按下空格时，`gameLoop()` 从小人当前所在的格子启动自动寻路。
2. 每进入一层递归，就把当前格加入 `visited`，调用 `onStep(row, column)` 显示这一步，然后判断是否到达出口。
3. 按上、下、左、右的顺序检查相邻格，跳过越界、墙壁以及已经搜索过的格子。遇到可以进入的格子，就把它的行列传给下一层递归。
4. 如果子分支无解，上一层用自己保留的行列再次调用 `onStep()`，把小人画回分叉处，再尝试下一个方向。如果已经找到出口或收到退出请求，就把结果逐层返回。
5. `animateStep()` 更新小人的坐标和轨迹，重绘窗口，再等待约 70 毫秒。等待期间收到窗口关闭事件时，它会设置 `quitRequested` 并取消搜索。

### 递归坐标与小人位置

每次递归调用按值接收自己的 `row` 和 `column`。例如，`search(3, 5, ...)` 向右尝试时，会调用 `search(3, 6, ...)`。下一层通过 `onStep(3, 6)` 调用 `GameManage::animateStep(3, 6)`，真正更新小人的成员变量 `curX` 和 `curY`。如果走到死路，上一层仍然保存着 `(3, 5)`，可以用 `onStep(3, 5)` 把小人画回原处。

`visited` 保存本轮已搜索的格子，用来避免递归绕圈。`trail` 保存手动或自动走过的格子，用来画红点，回退时红点仍会保留。较深的递归层退出后，它搜索过的格子也会留在 `visited` 中。

设从起点可达的通道格数为 $V$。每格至多进入一次，每次最多检查四个相邻格，使用 `std::set` 查找和插入时，搜索时间复杂度为 $O(V\log V)$（不计绘制和动画等待），额外空间复杂度为 $O(V)$。这里按固定方向顺序找第一条可达路径，最短步数则用广度优先搜索单独核对。

## 编译和运行

仓库使用 CMake 3.16 或更高版本、支持 C++11 的编译器和 SDL2。macOS 上可以用 Homebrew 安装 SDL2（`brew install sdl2`）。在仓库根目录运行：

```bash
cmake -S . -B build
cmake --build build
cd build
./SDL_Maze
```

CMake 会把 `map.bmp`、`man.bmp` 和 `win.bmp` 复制到构建目录。程序按相对路径加载图片，所以从 `build` 目录启动。方向键手动移动，空格从当前格启动自动寻路，到达出口后会显示胜利图片。

## 运行结果

本次使用 Apple Clang 21.0.0、CMake 4.4.2 和 SDL2 2.32.74 在 macOS 上编译。用仓库里的地图调用实际的 `maze::findExit()`，统计回调次数和经过的不同格子，再用同一张地图做广度优先搜索。

| 检查项 | 结果 |
| --- | ---: |
| 是否到达出口 `(31, 36)` | 是 |
| 深度优先搜索经过的不同格子 | 424 格 |
| 动画回调次数（包含起点） | 633 次 |
| 自动寻路移动次数（包含回退） | 632 步 |
| 广度优先搜索测得的最短距离 | 214 步 |

632 步是一次完整寻路过程中小人前进和回退的总次数。214 步是入口到出口的最短距离，两项统计的含义不同。

SDL 检查使用 `dummy` 视频驱动和程序注入的事件。注入空格按键后，程序约 47.6 秒退出游戏循环，包含寻路动画及 3 秒胜利画面等待。定时在 150 毫秒后注入 `SDL_QUIT`，游戏循环约 156 毫秒即结束。本次验证覆盖程序的寻路和事件处理，桌面窗口的实际显示效果与实体键盘操作仍未实测。

## 完整代码

以下附上实验全部 5 个 C++ 源文件与头文件，以及 CMake 构建配置。完整地图数组已包含在 `include/GameManage.h`，运行所需的 BMP 素材和 Code::Blocks 工程文件可从上方仓库下载。

### CMakeLists.txt

```cmake title="CMakeLists.txt"
cmake_minimum_required(VERSION 3.16)
project(SDL_Maze LANGUAGES CXX)

find_package(SDL2 CONFIG REQUIRED)

add_executable(SDL_Maze
    main.cpp
    src/GameManage.cpp
    include/GameManage.h
    src/MazeSolver.cpp
    include/MazeSolver.h
)

target_compile_features(SDL_Maze PRIVATE cxx_std_11)
target_include_directories(SDL_Maze PRIVATE include)

if(TARGET SDL2::SDL2main)
    target_link_libraries(SDL_Maze PRIVATE SDL2::SDL2main)
endif()
target_link_libraries(SDL_Maze PRIVATE SDL2::SDL2)

foreach(bitmap IN ITEMS map.bmp man.bmp win.bmp)
    configure_file("${bitmap}" "${bitmap}" COPYONLY)
endforeach()
```

### main.cpp

```cpp title="main.cpp"
#include "GameManage.h"

int main() {
    auto* gm = new GameManage();

    while(gm -> gameLoop()) {   //胜利的时候gameloop返回false,即推出尝试
        SDL_Delay(10);  //否则,中间sleep 10ms 后进行下一轮调用
    }

    gm->kill();
}
```

### include/GameManage.h

```cpp title="include/GameManage.h"
#ifndef GAMEMANAGE_H
#define GAMEMANAGE_H

#define MapSize 37
#define MapUnit 20

#include <SDL2/SDL.h>
#include <iostream>

using namespace std;

class GameManage {
    public:
        GameManage();
        virtual ~GameManage() = default;
        bool initSDL();
        bool loadImage();
        bool gameLoop();
        void kill() const;

    private:
        SDL_Window *window{};
        SDL_Surface *winSurface{};
        SDL_Surface *MapLayer{};
        SDL_Surface *ManLayer{};
        SDL_Surface *WinLayer{};
        int curX{}, curY{}; //记录当前小人的位置
        bool trail[MapSize][MapSize] = {};  //轨迹数组,用来记录那些点走过
        bool quitRequested = false; //用于存储关闭游戏的请求
        void drawMaze() const;
        bool animateStep(int row, int column);
        int mapArray[MapSize][MapSize] = {  //游戏地图数组
        {1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1},
        {1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1},
        {1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1},
        {1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1},
        {1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1},
        {1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1},
        {1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1},
        {1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1},
        {1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1},
        {1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1},
        {1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1},
        {1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1},
        {1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1},
        {1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1},
        {1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1},
        {1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1},
        {1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1},
        {1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1},
        {1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1},
        {1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1},
        {1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1},
        {1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1},
        {1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1},
        {1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1},
        {1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1},
        {1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1},
        {1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1},
        {1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1},
        {1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1},
        {1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1},
        {1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1},
        {1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0},
        {1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1},
        {1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1},
        {1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1},
        {1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1},
        {1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1}
        };

        //用来检测是否可以往上下左右移动
        bool canMoveRight(int x,int y) const;
        bool canMoveLeft(int x,int y) const;
        bool canMoveUp(int x,int y) const;
        bool canMoveDown(int x,int y) const;
};

#endif // GAMEMANAGE_H
```

### src/GameManage.cpp

```cpp title="src/GameManage.cpp"
#include "GameManage.h"
#include "MazeSolver.h"

namespace {
    constexpr int ExitRow = 31;
    constexpr int ExitColumn = 36;
    constexpr Uint32 AutoStepDelay = 70;
}


GameManage::GameManage() {
    //ctor
    initSDL();
    loadImage();
}

bool GameManage::initSDL() {
    if (SDL_Init(SDL_INIT_EVERYTHING)<0) {   //异常情况
        cerr << "Error initializing SDL: " << SDL_GetError() << endl;
        system("pause");
        return false;
    }

    window = SDL_CreateWindow("Example", SDL_WINDOWPOS_UNDEFINED,SDL_WINDOWPOS_UNDEFINED,   //绘制窗口
                              MapSize*MapUnit,MapSize*MapUnit, SDL_WINDOW_SHOWN);

    if (!window) {  //异常情况
        cout << "Error creating window: " << SDL_GetError() << endl;
        system("pause");
        return false;
    }

    winSurface = SDL_GetWindowSurface(window);  //初始化画布

    if (!winSurface) {  //异常情况
        cout << "Error getting surface: " << SDL_GetError() << endl;
        system("pause");
        return false;
    }

    curX = 0;   //初始化小人位置
    curY = 5;
    return true;
}

bool GameManage::loadImage() {
    //分别读取小人、地图、胜利的图片
    SDL_Surface *temp_map = SDL_LoadBMP("map.bmp");
    SDL_Surface *temp_man = SDL_LoadBMP("man.bmp");
    SDL_Surface *temp_win = SDL_LoadBMP("win.bmp");

    // make sure loads succeeded    异常情况处理
    if(!temp_map || !temp_man || !temp_win) {
        cout<<"Error loading images: "<<SDL_GetError()<<endl;
        system("pause");
        return false;
    }

    // format surfaces  读取后释放
    MapLayer = SDL_ConvertSurface(temp_map, winSurface -> format, 0);
    ManLayer = SDL_ConvertSurface(temp_man, winSurface -> format, 0);
    WinLayer = SDL_ConvertSurface(temp_win, winSurface -> format, 0);
    //free temporary surfaces
    SDL_FreeSurface(temp_map);
    SDL_FreeSurface(temp_man);
    SDL_FreeSurface(temp_win);

    // make sure format succeed     异常情况处理
    if(!MapLayer || !ManLayer || !WinLayer) {
        cout<<"Error converting surface: "<<SDL_GetError()<<endl;
        system("pause");
        return false;
    }
    return true;
}

bool GameManage::gameLoop() {
    static bool renderWin = false;
    SDL_Event e;    //用来存放事件
    trail[curX][curY] = true;
    while(SDL_PollEvent(&e)!=0) {   //处理事件
        if (e.type == SDL_QUIT) {   //异常处理
            return false;
        }
        if (!renderWin) {
            //没赢? 处理事件
            switch (e.type) {
                case SDL_KEYDOWN: //按键按下的事件处理
                    switch (e.key.keysym.sym) {
                        //所按下的按键
                        case SDLK_SPACE: {
                            //按下空格的事件处理,开始深度优先算法
                            if (!e.key.repeat) {
                                //第一次按下,非重复(例如长按)
                                const auto canEnter = [this](const int row, const int column) {
                                    //可达lambda函数
                                    return row >= 0 && row < MapSize && column >= 0 && column < MapSize
                                           && mapArray[row][column] == 0; //仅当未越界且非墙壁的情况下可达
                                };

                                const auto onStep = [this](const int row, const int column) {
                                    //回调lambda函数,用于处理自动寻路小人移动后的画布重绘
                                    return animateStep(row, column);
                                };

                                renderWin = maze::findExit(curX, curY, ExitRow, ExitColumn, canEnter, onStep);

                                if (quitRequested) {
                                    //按下退出键?
                                    return false;
                                }
                            }
                            break;
                        }

                //玩家手动寻路事件
                        case SDLK_UP: // KEY_UP:
                            if (canMoveUp(curX, curY)) curX -= 1;
                            break;
                        case SDLK_DOWN: //KEY_DOWN:
                            if (canMoveDown(curX, curY)) curX += 1;
                            break;
                        case SDLK_LEFT: //KEY_LEFT:
                            if (canMoveLeft(curX, curY)) curY -= 1;
                            break;
                        case SDLK_RIGHT: //KEY_RIGHT:
                            if (canMoveRight(curX, curY)) curY += 1;
                            break;
                    }
                    trail[curX][curY] = true;
                    break;
            }
        }
    }

    drawMaze();

    // render win 300*198 pixels    胜利事件
    if(curY == ExitColumn && curX == ExitRow) {
        renderWin = true;
        SDL_Rect dest_win;
        dest_win.x = (740-300)/2;
        dest_win.y = (740-198)/2;
        dest_win.w = 300;
        dest_win.h = 198;
        SDL_BlitScaled(WinLayer, NULL, winSurface, &dest_win);
    }
    SDL_UpdateWindowSurface(window);
    if(renderWin) {
        SDL_Delay(3000);
        return false;   //胜利?sleep后返回false
    }
    return true;    //失败则返回true
}

void GameManage::drawMaze() const {
    SDL_BlitSurface(MapLayer, nullptr, winSurface, nullptr);
    // render man   人像位置确定
    SDL_Rect dest;
    dest.x = curY * MapUnit;
    dest.y = curX * MapUnit;
    dest.w = MapUnit;
    dest.h = MapUnit;
    SDL_BlitScaled(ManLayer, nullptr, winSurface, &dest);

    const Uint32 red = SDL_MapRGB(winSurface -> format, 220, 0, 0);
    for (int row = 0; row < MapSize; ++row) {
        for (int column = 0; column < MapSize; ++column) {
            if (trail[row][column]) {   //走过?绘制红点
                SDL_Rect dot = {column * MapUnit + 2, row * MapUnit + 2, 4, 4};
                SDL_FillRect(winSurface, &dot, red);
            }
        }
    }
}

bool GameManage::animateStep(const int row, const int column) {
    curX = row;
    curY = column;
    trail[row][column] = true;
    drawMaze();
    SDL_UpdateWindowSurface(window);

    const Uint32 start = SDL_GetTicks();    //保存开始时间戳
    Uint32 elapsed = 0; //所经过的时间(ms)
    SDL_Event event;
    while (elapsed < AutoStepDelay) {
        if (SDL_WaitEventTimeout(&event, static_cast<int>(AutoStepDelay - elapsed)) == 1
            && event.type == SDL_QUIT) {    //或得到了事件并且事件为推出时间
            quitRequested = true;
            return false;
        }
        elapsed = SDL_GetTicks() - start;
    }   //本质计时器
    return true;
}

void GameManage::kill() const {
    SDL_FreeSurface(WinLayer);
    SDL_FreeSurface(ManLayer);
    SDL_FreeSurface(MapLayer);

    SDL_DestroyWindow(window);
    SDL_Quit();
}

inline bool GameManage::canMoveRight(const int x, const int y) const {
    if(y+1>MapSize-1) return false;
    if(mapArray[x][y+1]==0) return true;
    else return false;
}

inline bool GameManage::canMoveLeft(const int x, const int y) const {
    if(y-1<0) return false;
    if(mapArray[x][y-1]==0) return true;
    else return false;
}

inline bool GameManage::canMoveUp(const int x, const int y) const {
    if(x-1<0) return false;
    if(mapArray[x-1][y]==0) return true;
    else return false;
}

inline bool GameManage::canMoveDown(const int x, const int y) const {
    if(x+1>MapSize-1) return false;
    if(mapArray[x+1][y]==0) return true;
    else return false;
}
```

### include/MazeSolver.h

```cpp title="include/MazeSolver.h"
#ifndef MAZESOLVER_H
#define MAZESOLVER_H

#include <functional>

namespace maze {

// canEnter 判断相邻格是否合法。onStep 通知前进或回退，返回 false 时取消搜索。
bool findExit(int row, int column, int exitRow, int exitColumn,
              const std::function<bool(int, int)> &canEnter,
              const std::function<bool(int, int)> &onStep);

}

#endif
```

### src/MazeSolver.cpp

```cpp title="src/MazeSolver.cpp"
#include "MazeSolver.h"

#include <set>
#include <utility>

namespace {
    enum class SearchResult {
        Found,
        DeadEnd,
        Cancelled
    };

    // 每格只搜索一次。子分支无解时，先回到当前格，再尝试下一个方向。
    SearchResult search(int row, int column, const int exitRow, const int exitColumn,
                        const std::function<bool(int, int)> &canEnter,
                        const std::function<bool(int, int)> &onStep,
                        std::set<std::pair<int, int> > &visited) {
        visited.emplace(row, column);
        if (!onStep(row, column)) { //用户选择退出?
            return SearchResult::Cancelled;
        }

        if (row == exitRow && column == exitColumn) {
            return SearchResult::Found;
        }

        constexpr int directions[4][2] = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}}; //上下左右的方向
        for (const auto &direction: directions) {   //遍历上下左右,分别进行尝试
            const int nextRow = row + direction[0]; //下一个尝试的位置
            const int nextColumn = column + direction[1];
            if (!canEnter(nextRow, nextColumn) || visited.count({nextRow, nextColumn}) != 0) {  //不可达/已走过?跳过这次尝试
                continue;
            }

            const auto result = search(nextRow, nextColumn, exitRow, exitColumn,
                                       canEnter, onStep, visited);  //递归尝试,直至明确死路、不可达、已达,并return结果给result
            if (result != SearchResult::DeadEnd) {  //如果不为死路?要么找到了要么被关掉了,直接return
                return result;
            }
            if (!onStep(row, column)) { //被取消了?
                return SearchResult::Cancelled;
            }
        }
        return SearchResult::DeadEnd;   //完成了所有的递归尝试,没找到出口
    }
}

bool maze::findExit(const int row, const int column, const int exitRow, const int exitColumn,
                    const std::function<bool(int, int)> &canEnter,
                    const std::function<bool(int, int)> &onStep) {
    std::set<std::pair<int, int> > visited;
    return canEnter(row, column)
           && search(row, column, exitRow, exitColumn, canEnter, onStep, visited) == SearchResult::Found;
}
```
