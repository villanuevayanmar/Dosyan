#include "graphics.h"

#define DOSYAN_IMPORT(name) __attribute__((import_module("env"), import_name(name)))

extern void host_init(int width, int height) DOSYAN_IMPORT("dosyan_bgi_init");
extern void host_close(void) DOSYAN_IMPORT("dosyan_bgi_close");
extern void host_clear(void) DOSYAN_IMPORT("dosyan_bgi_clear");
extern void host_set_color(int color) DOSYAN_IMPORT("dosyan_bgi_set_color");
extern void host_set_background(int color) DOSYAN_IMPORT("dosyan_bgi_set_background");
extern void host_set_fill(int pattern, int color) DOSYAN_IMPORT("dosyan_bgi_set_fill");
extern void host_set_line(int style, int width) DOSYAN_IMPORT("dosyan_bgi_set_line");
extern void host_set_viewport(int left, int top, int right, int bottom, int clip) DOSYAN_IMPORT("dosyan_bgi_set_viewport");
extern void host_line(int x1, int y1, int x2, int y2) DOSYAN_IMPORT("dosyan_bgi_line");
extern void host_rectangle(int left, int top, int right, int bottom) DOSYAN_IMPORT("dosyan_bgi_rectangle");
extern void host_circle(int x, int y, int radius) DOSYAN_IMPORT("dosyan_bgi_circle");
extern void host_ellipse(int x, int y, int start, int end, int rx, int ry, int fill) DOSYAN_IMPORT("dosyan_bgi_ellipse");
extern void host_arc(int x, int y, int start, int end, int radius) DOSYAN_IMPORT("dosyan_bgi_arc");
extern void host_pixel(int x, int y, int color) DOSYAN_IMPORT("dosyan_bgi_pixel");
extern int host_get_pixel(int x, int y) DOSYAN_IMPORT("dosyan_bgi_get_pixel");
extern void host_text(int x, int y, const char *text) DOSYAN_IMPORT("dosyan_bgi_text");
extern void host_bar(int left, int top, int right, int bottom) DOSYAN_IMPORT("dosyan_bgi_bar");
extern void host_pieslice(int x, int y, int start, int end, int rx, int ry, int fill) DOSYAN_IMPORT("dosyan_bgi_pieslice");
extern void host_poly(const int *points, int count, int fill) DOSYAN_IMPORT("dosyan_bgi_poly");

static int current_color = WHITE;
static int background_color = BLACK;
static int fill_color = WHITE;
static int fill_pattern = SOLID_FILL;
static int line_style = SOLID_LINE;
static int line_width = NORM_WIDTH;
static int cursor_x = 0;
static int cursor_y = 0;
static int graph_error = 0;

void initgraph(int *graphdriver, int *graphmode, const char *pathtodriver) {
    (void)pathtodriver;
    if (graphdriver) *graphdriver = VGA;
    if (graphmode) *graphmode = VGAHI;
    current_color = WHITE;
    background_color = BLACK;
    fill_color = WHITE;
    fill_pattern = SOLID_FILL;
    line_style = SOLID_LINE;
    line_width = NORM_WIDTH;
    graph_error = 0;
    host_init(640, 480);
}

void closegraph(void) { host_close(); }
void restorecrtmode(void) { host_close(); }
void cleardevice(void) { host_clear(); }
void clearviewport(void) { host_clear(); }
void setcolor(int color) { current_color = color & 15; host_set_color(current_color); }
int getcolor(void) { return current_color; }
void setbkcolor(int color) { background_color = color & 15; host_set_background(background_color); }
int getbkcolor(void) { return background_color; }
void setfillstyle(int pattern, int color) { fill_pattern = pattern; fill_color = color & 15; host_set_fill(fill_pattern, fill_color); }
void setlinestyle(int style, unsigned upattern, int thickness) { (void)upattern; line_style = style; line_width = thickness; host_set_line(line_style, line_width); }
void setviewport(int left, int top, int right, int bottom, int clip) { host_set_viewport(left, top, right, bottom, clip); }
void line(int x1, int y1, int x2, int y2) { host_line(x1, y1, x2, y2); }
void moveto(int x, int y) { cursor_x = x; cursor_y = y; }
void lineto(int x, int y) { host_line(cursor_x, cursor_y, x, y); cursor_x = x; cursor_y = y; }
void rectangle(int left, int top, int right, int bottom) { host_rectangle(left, top, right, bottom); }
void circle(int x, int y, int radius) { host_circle(x, y, radius); }
void ellipse(int x, int y, int start, int end, int rx, int ry) { host_ellipse(x, y, start, end, rx, ry, 0); }
void arc(int x, int y, int start, int end, int radius) { host_arc(x, y, start, end, radius); }
void putpixel(int x, int y, int color) { host_pixel(x, y, color & 15); }
int getpixel(int x, int y) { return host_get_pixel(x, y); }
void outtextxy(int x, int y, const char *text) { host_text(x, y, text); }
void bar(int left, int top, int right, int bottom) { host_bar(left, top, right, bottom); }
void bar3d(int left, int top, int right, int bottom, int depth, int topflag) {
    host_bar(left, top, right, bottom);
    if (topflag) {
        host_line(left, top, left + depth, top - depth);
        host_line(left + depth, top - depth, right + depth, top - depth);
        host_line(right, top, right + depth, top - depth);
        host_line(right, top, right + depth, bottom - depth);
        host_line(right + depth, bottom - depth, right, bottom);
    }
}
void fillellipse(int x, int y, int rx, int ry) { host_ellipse(x, y, 0, 360, rx, ry, 1); }
void pieslice(int x, int y, int start, int end, int radius) { host_pieslice(x, y, start, end, radius, radius, 1); }
void sector(int x, int y, int start, int end, int rx, int ry) { host_pieslice(x, y, start, end, rx, ry, 1); }
void drawpoly(int count, const int *points) { host_poly(points, count, 0); }
void fillpoly(int count, const int *points) { host_poly(points, count, 1); }
int getmaxx(void) { return 639; }
int getmaxy(void) { return 479; }
int graphresult(void) { return graph_error; }
const char *grapherrormsg(int errorcode) { (void)errorcode; return "No graphics error"; }
