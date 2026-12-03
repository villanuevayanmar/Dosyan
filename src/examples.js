export const examples = {
  hello: `#include <stdio.h>

int main() {
    int a = 1;

    clrscr();
    printf("Hello %d", a);
    getch();
}`,
  shapes: `#include <graphics.h>

int main()
{
    int gd = DETECT, gm;

    initgraph(&gd, &gm, "C:\\TC\\BGI");

    setcolor(WHITE);
    circle(130, 120, 50);

    setcolor(YELLOW);
    rectangle(220, 70, 390, 170);

    setcolor(LIGHTGREEN);
    line(80, 260, 420, 260);

    setcolor(LIGHTCYAN);
    ellipse(270, 350, 0, 360, 100, 45);

    getch();
    closegraph();
    return 0;
}`,
  animation: `#include <graphics.h>

int main()
{
    int gd = DETECT, gm;
    int x;

    initgraph(&gd, &gm, "C:\\TC\\BGI");

    for (x = 40; x < 580; x += 5)
    {
        cleardevice();
        setcolor(YELLOW);
        circle(x, 220, 35);
        delay(35);
    }

    getch();
    closegraph();
    return 0;
}`
};
