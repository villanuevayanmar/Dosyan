#ifndef DOSYAN_CONIO_H
#define DOSYAN_CONIO_H

int getch(void)
{
    int key;
#asm
    mov ah, 00h
    int 16h
    xor ah, ah
    mov [bp-2], ax
#endasm
    return key;
}

int getche(void)
{
    int key;
    key = getch();
    putchar(key);
    return key;
}

int kbhit(void)
{
    int ready;
#asm
    mov ah, 01h
    int 16h
    jz __dosyan_kbhit_no
    mov ax, 1
    jmp __dosyan_kbhit_done
__dosyan_kbhit_no:
    xor ax, ax
__dosyan_kbhit_done:
    mov [bp-2], ax
#endasm
    return ready;
}

void clrscr(void)
{
#asm
    mov ax, 0003h
    int 10h
#endasm
}

#endif
