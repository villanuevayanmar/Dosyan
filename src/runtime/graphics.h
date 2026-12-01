#ifndef DOSYAN_GRAPHICS_H
#define DOSYAN_GRAPHICS_H

#ifdef __cplusplus
extern "C" {
#endif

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
#define SOLID 0
#define DOTTED 1
#define CENTER 2
#define DASHED 3
#define USERBIT 4

void initgraph(int *graphdriver, int *graphmode, const char *pathtodriver);
void closegraph(void);
void restorecrtmode(void);
void cleardevice(void);
void clearviewport(void);
void setcolor(int color);
int getcolor(void);
void setbkcolor(int color);
int getbkcolor(void);
void setfillstyle(int pattern, int color);
void setlinestyle(int linestyle, unsigned upattern, int thickness);
void setviewport(int left, int top, int right, int bottom, int clip);
void line(int x1, int y1, int x2, int y2);
void moveto(int x, int y);
void lineto(int x, int y);
void rectangle(int left, int top, int right, int bottom);
void circle(int x, int y, int radius);
void ellipse(int x, int y, int stangle, int endangle, int xradius, int yradius);
void arc(int x, int y, int stangle, int endangle, int radius);
void putpixel(int x, int y, int color);
int getpixel(int x, int y);
void outtextxy(int x, int y, const char *text);
void bar(int left, int top, int right, int bottom);
void bar3d(int left, int top, int right, int bottom, int depth, int topflag);
void fillellipse(int x, int y, int xradius, int yradius);
void pieslice(int x, int y, int stangle, int endangle, int radius);
void sector(int x, int y, int stangle, int endangle, int xradius, int yradius);
void drawpoly(int numpoints, const int *polypoints);
void fillpoly(int numpoints, const int *polypoints);
int getmaxx(void);
int getmaxy(void);
int graphresult(void);
const char *grapherrormsg(int errorcode);
void delay(unsigned milliseconds);
int getch(void);
int kbhit(void);
void clrscr(void);

#ifdef __cplusplus
}
#endif
#endif
