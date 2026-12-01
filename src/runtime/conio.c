#include <stdio.h>

#define DOSYAN_IMPORT(name) __attribute__((import_module("env"), import_name(name)))
extern int host_getch(void) DOSYAN_IMPORT("dosyan_getch");
extern int host_kbhit(void) DOSYAN_IMPORT("dosyan_kbhit");
extern void host_console_clear(void) DOSYAN_IMPORT("dosyan_console_clear");
extern void host_delay(unsigned milliseconds) DOSYAN_IMPORT("dosyan_delay");

int getch(void) { fflush(stdout); return host_getch(); }
int getche(void) { int ch; fflush(stdout); ch = host_getch(); return ch; }
int kbhit(void) { return host_kbhit(); }
void clrscr(void) { host_console_clear(); }
void delay(unsigned milliseconds) { host_delay(milliseconds); }
