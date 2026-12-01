#ifndef DOSYAN_CONIO_H
#define DOSYAN_CONIO_H

int getch(void)
{
#asm
    mov ah, 00h
    int 16h
    xor ah, ah
#endasm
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
#asm
    mov ah, 01h
    int 16h
    jnz __dosyan_kbhit_yes
    xor ax, ax
    jmp __dosyan_kbhit_done
__dosyan_kbhit_yes:
    mov ax, 1
__dosyan_kbhit_done:
#endasm
}

void clrscr(void)
{
#asm
    mov ax, 0003h
    int 10h
#endasm
}

#endif
