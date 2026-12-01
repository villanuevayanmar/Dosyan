export const examples = {
  submarine: `#include <graphics.h>
#include <conio.h>

int main()
{
    int gd = DETECT, gm;

    initgraph(&gd, &gm, "C:\\TC\\BGI");

    /* SUBMARINE */
    rectangle(100, 160, 300, 230);
    circle(300, 195, 35);

    circle(140, 195, 12);
    circle(185, 195, 12);
    circle(230, 195, 12);

    rectangle(175, 130, 225, 160);

    line(100, 160, 65, 135);
    line(65, 135, 65, 185);
    line(65, 185, 100, 230);

    getch();
    closegraph();
    return 0;
}`,
  hello: `#include <stdio.h>

int main()
{
    clrscr();
    printf("Hello World");
    getch();
    return 0;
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
