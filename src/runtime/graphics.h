#ifndef DOSYAN_GRAPHICS_H
#define DOSYAN_GRAPHICS_H

#include <stdio.h>

#define DETECT 0
#define VGA 9
#define VGAHI 2
#define CGA 1
#define CGAHI 1
#define EGA 3
#define EGAHI 1

#define BLACK 0
#define BLUE 1
#define GREEN 2
#define CYAN 3
#define RED 4
#define MAGENTA 5
#define BROWN 6
#define LIGHTGRAY 7
#define DARKGRAY 8
#define LIGHTBLUE 9
#define LIGHTGREEN 10
#define LIGHTCYAN 11
#define LIGHTRED 12
#define LIGHTMAGENTA 13
#define YELLOW 14
#define WHITE 15

#define SOLID_LINE 0
#define DOTTED_LINE 1
#define CENTER_LINE 2
#define DASHED_LINE 3
#define USERBIT_LINE 4
#define NORM_WIDTH 1
#define THICK_WIDTH 3

#define EMPTY_FILL 0
#define SOLID_FILL 1
#define LINE_FILL 2
#define LTSLASH_FILL 3
#define SLASH_FILL 4
#define BKSLASH_FILL 5
#define LTBKSLASH_FILL 6
#define HATCH_FILL 7
#define XHATCH_FILL 8
#define INTERLEAVE_FILL 9
#define WIDE_DOT_FILL 10
#define CLOSE_DOT_FILL 11
#define USER_FILL 12

#define COPY_PUT 0
#define XOR_PUT 1
#define OR_PUT 2
#define AND_PUT 3
#define NOT_PUT 4

#define grOk 0
#define MAXCOLORS 15

static int __dosyan_color = WHITE;
static int __dosyan_background = BLACK;
static int __dosyan_fill = WHITE;

#define __DOSYAN_EVENT0(name) printf("\x1E@DOSYAN|" name "\x1F\n", fflush(stdout))

#define initgraph(gd, gm, driver) \
    ((void)(*(gd) = VGA), (void)(*(gm) = VGAHI), __DOSYAN_EVENT0("INIT"))
#define closegraph() __DOSYAN_EVENT0("CLOSE")
#define restorecrtmode() __DOSYAN_EVENT0("CLOSE")
#define cleardevice() __DOSYAN_EVENT0("CLEAR")
#define clearviewport() __DOSYAN_EVENT0("CLEAR")
#define clrscr() __DOSYAN_EVENT0("CLRCONSOLE")

#define setcolor(c) \
    ((__dosyan_color = (c), printf("\x1E@DOSYAN|COLOR|%d\x1F\n", __dosyan_color, fflush(stdout))))
#define getcolor() (__dosyan_color)
#define setbkcolor(c) \
    ((__dosyan_background = (c), printf("\x1E@DOSYAN|BGCOLOR|%d\x1F\n", __dosyan_background, fflush(stdout))))
#define getbkcolor() (__dosyan_background)
#define setfillstyle(pattern, c) \
    ((__dosyan_fill = (c), printf("\x1E@DOSYAN|FILLSTYLE|%d|%d\x1F\n", (pattern), __dosyan_fill, fflush(stdout))))
#define setlinestyle(style, pattern, thickness) \
    printf("\x1E@DOSYAN|LINESTYLE|%d|%d|%u\x1F\n", (style), (thickness), (unsigned)(pattern), fflush(stdout))
#define setviewport(l, t, r, b, clip) \
    printf("\x1E@DOSYAN|VIEWPORT|%d|%d|%d|%d|%d\x1F\n", (l), (t), (r), (b), (clip), fflush(stdout))

#define line(x1, y1, x2, y2) \
    printf("\x1E@DOSYAN|LINE|%d|%d|%d|%d\x1F\n", (x1), (y1), (x2), (y2), fflush(stdout))
#define rectangle(l, t, r, b) \
    printf("\x1E@DOSYAN|RECTANGLE|%d|%d|%d|%d\x1F\n", (l), (t), (r), (b), fflush(stdout))
#define circle(x, y, radius) \
    printf("\x1E@DOSYAN|CIRCLE|%d|%d|%d\x1F\n", (x), (y), (radius), fflush(stdout))
#define ellipse(x, y, start, end, rx, ry) \
    printf("\x1E@DOSYAN|ELLIPSE|%d|%d|%d|%d|%d|%d\x1F\n", (x), (y), (start), (end), (rx), (ry), fflush(stdout))
#define arc(x, y, start, end, radius) \
    printf("\x1E@DOSYAN|ARC|%d|%d|%d|%d|%d\x1F\n", (x), (y), (start), (end), (radius), fflush(stdout))
#define putpixel(x, y, c) \
    printf("\x1E@DOSYAN|PIXEL|%d|%d|%d\x1F\n", (x), (y), (c), fflush(stdout))
#define getpixel(x, y) (0)
#define outtextxy(x, y, value) \
    printf("\x1E@DOSYAN|TEXT|%d|%d|%s\x1F\n", (x), (y), (value), fflush(stdout))
#define bar(l, t, r, b) \
    printf("\x1E@DOSYAN|BAR|%d|%d|%d|%d\x1F\n", (l), (t), (r), (b), fflush(stdout))
#define bar3d(l, t, r, b, depth, topflag) \
    printf("\x1E@DOSYAN|BAR3D|%d|%d|%d|%d|%d|%d\x1F\n", (l), (t), (r), (b), (depth), (topflag), fflush(stdout))
#define fillellipse(x, y, rx, ry) \
    printf("\x1E@DOSYAN|FILLELLIPSE|%d|%d|%d|%d\x1F\n", (x), (y), (rx), (ry), fflush(stdout))
#define pieslice(x, y, start, end, radius) \
    printf("\x1E@DOSYAN|PIESLICE|%d|%d|%d|%d|%d\x1F\n", (x), (y), (start), (end), (radius), fflush(stdout))
#define sector(x, y, start, end, rx, ry) \
    printf("\x1E@DOSYAN|SECTOR|%d|%d|%d|%d|%d|%d\x1F\n", (x), (y), (start), (end), (rx), (ry), fflush(stdout))

#define getmaxx() 639
#define getmaxy() 479
#define getmaxcolor() 15
#define graphresult() 0
#define grapherrormsg(error) ("No graphics error")
#define delay(milliseconds) printf("\x1E@DOSYAN|DELAY|%d\x1F\n", (milliseconds), fflush(stdout))
#define getch() ((void)__DOSYAN_EVENT0("GETCH"), 0)
#define getche() ((void)__DOSYAN_EVENT0("GETCH"), 0)
#define kbhit() 0

static void drawpoly(int count, int *points)
{
    int i;
    printf("\x1E@DOSYAN|POLY|%d|0", count, fflush(stdout));
    for (i = 0; i < count * 2; i++)
        printf("|%d", points[i]);
    printf("\x1F\n");
    fflush(stdout);
}

static void fillpoly(int count, int *points)
{
    int i;
    printf("\x1E@DOSYAN|POLY|%d|1", count, fflush(stdout));
    for (i = 0; i < count * 2; i++)
        printf("|%d", points[i]);
    printf("\x1F\n");
    fflush(stdout);
}

#endif
