/* Code-tracing questions, Weeks 8-12. Same format as data-code.js:
   c(topic, set, source, question, code, answer, accept[], stepsHTML). accept is normalised
   (lowercase, spaces and 0x removed) before comparing. Questions marked 'new' are modelled on the
   image-based quiz questions (gdb, ASan, netstat, SQL output) but written from scratch. */
(function () {
  let n = CODE.length;
  function c(t, set, src, q, code, ans, accept, steps) {
    CODE.push({ id: 'c' + (++n), t, set, src, q, code, ans, accept, steps });
  }

  /* ---------- T9 stack errors ---------- */
  c('t9', 'new', 'W8 Stack Errors p23', 'The user types ABCDEFABCDEF and presses Enter. The array <code>input</code> sits directly below <code>pin</code> on the stack and the program does not crash. What is printed after "pin = "?',
`#include <stdio.h>

int main(void)
{
    char pin[7] = "abcdef";
    char input[7];            /* 7 bytes directly below pin */

    printf("Enter PIN: ");
    scanf("%s", input);       /* no field width! */
    printf("pin = %s\\n", pin);
    return 0;
}`, 'BCDEF', ['bcdef'],
`<ol><li>input has room for 7 bytes: <code>A B C D E F A</code>.</li><li>scanf keeps writing: the remaining <code>B C D E F</code> and the terminating <code>\\0</code> spill into pin.</li><li>pin now holds <code>BCDEF\\0f</code>; printing stops at \\0 → <b>BCDEF</b>.</li><li>Fix: <code>scanf("%6s", input)</code>.</li></ol>`);

  c('t9', 'new', 'THQ4 Q90 style', 'Two arrays are laid out next to each other in memory. What 8-byte value does <code>x/gx &amp;arr2</code> print? Uppercase hex, no 0x, no leading zeros.',
`char arr2[4] = "123";                  /* at address A     */
char arr3[4] = { 'e', 'f', 'g', 'h' }; /* at address A + 4 */

(gdb) x/gx &arr2`, '6867666500333231', ['6867666500333231'],
`<ol><li>Bytes from low to high address: '1' '2' '3' '\\0' 'e' 'f' 'g' 'h' = <code>31 32 33 00 65 66 67 68</code>.</li><li>x/gx reads them as one little-endian 8-byte number: the highest address is the most significant byte.</li><li>Read right to left: <b>0x6867666500333231</b>.</li></ol>`);

  c('t9', 'new', 'THQ4 Q82 style', 'Execution is stopped inside func1(), which was called by main. What address will be popped from the stack into rip when func1() returns? Uppercase hex, no 0x, no leading zeros.',
`(gdb) disas main
Dump of assembler code for function main:
   0x0000000000401130 <+0>:   push   %rbp
   0x0000000000401131 <+1>:   mov    %rsp,%rbp
   0x0000000000401134 <+4>:   mov    $0xa,%edi
   0x0000000000401139 <+9>:   call   0x401106 <func1>
   0x000000000040113e <+14>:  mov    %eax,-0x4(%rbp)
   0x0000000000401141 <+17>:  mov    $0x0,%eax
   0x0000000000401146 <+22>:  leave
   0x0000000000401147 <+23>:  ret`, '40113E', ['40113e'],
`<ol><li><code>call</code> pushes the address of the <b>next</b> instruction after the call.</li><li>The call is at 0x401139; the next instruction is at <b>0x40113e</b> (call is 5 bytes).</li><li><code>ret</code> in func1 pops that value into rip → 40113E.</li></ol>`);

  /* ---------- T10 mitigation ---------- */
  c('t10', 'new', 'W8 Mitigation p15 / THQ4 Q23', 'The function below reads a string into a buffer. What is the minimum number of characters the user must type to overwrite the stack canary? (decimal)',
`   0x401136 <+0>:   push   %rbp
   0x401137 <+1>:   mov    %rsp,%rbp
   0x40113a <+4>:   sub    $0x20,%rsp
   0x40113e <+8>:   mov    %fs:0x28,%rax
   0x401147 <+17>:  mov    %rax,-0x8(%rbp)
   0x40114b <+21>:  xor    %eax,%eax
   0x40114d <+23>:  lea    -0x16(%rbp),%rax      # buffer address
   0x401151 <+27>:  mov    %rax,%rsi
   0x401154 <+30>:  mov    $0x402004,%edi        # "%s"
   0x401159 <+35>:  mov    $0x0,%eax
   0x40115e <+40>:  call   0x401040 <__isoc99_scanf@plt>`, '15', ['15'],
`<ol><li>The canary comes from <code>%fs:0x28</code> and is stored at <code>-0x8(%rbp)</code> = rbp − 8.</li><li>The buffer starts at <code>-0x16(%rbp)</code> = rbp − 22.</li><li>Bytes before the canary: 22 − 8 = 14 (rbp−22 … rbp−9).</li><li>The 15th character lands on rbp − 8 → <b>15</b>.</li></ol>`);

  c('t10', 'new', 'THQ4 Q94 style', 'Below is <code>disas /r func1</code>. Give the raw bytes of the instruction that loads the stack canary into a general-purpose register. Uppercase hex bytes separated by single spaces, e.g. <code>A3 55 C7 2F</code>.',
`(gdb) disas /r func1
   0x401136 <+0>:   55                          push   %rbp
   0x401137 <+1>:   48 89 e5                    mov    %rsp,%rbp
   0x40113a <+4>:   48 83 ec 20                 sub    $0x20,%rsp
   0x40113e <+8>:   64 48 8b 04 25 28 00 00 00  mov    %fs:0x28,%rax
   0x401147 <+17>:  48 89 45 f8                 mov    %rax,-0x8(%rbp)
   0x40114b <+21>:  31 c0                       xor    %eax,%eax`, '64 48 8B 04 25 28 00 00 00', ['64488b042528000000'],
`<ol><li>The canary lives at <code>%fs:0x28</code>.</li><li>The instruction reading it into a register is <code>mov %fs:0x28,%rax</code>.</li><li>Its bytes: <b>64 48 8B 04 25 28 00 00 00</b> (64 = fs segment prefix, 48 = 64-bit operand, 28 00 00 00 = offset 0x28).</li><li>The next line stores it at rbp−8 — that is a write to memory, not the load.</li></ol>`);

  /* ---------- T11 heap ---------- */
  c('t11', 'new', 'W9 Heap p12', 'What does this program print? (decimal)',
`#include <stdio.h>
#include <stdint.h>

int main(void)
{
    uint8_t count = 30, size = 10;
    uint8_t total = count * size;   /* bytes to malloc */
    printf("%d\\n", total);
    return 0;
}`, '44', ['44'],
`<ol><li>30 × 10 = 300.</li><li>uint8_t holds 0–255, so it wraps: 300 − 256 = <b>44</b>.</li><li>malloc(total) would give a 44-byte buffer for 300 bytes of data → heap overflow later.</li></ol>`);

  c('t11', 'new', 'W9 Heap p9 / ICQ5 Q2', 'Assume a and b are 0x20 (32) bytes apart, as in the lecture, and the program does not crash. What is printed?',
`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void)
{
    char *a = malloc(10);
    char *b = malloc(10);
    strcpy(b, "hi");
    strcpy(a, "0123456789ABCDEFGHIJKLMNOPQRSTUVwxyz");
    printf("%s\\n", b);
    return 0;
}`, 'wxyz', ['wxyz'],
`<ol><li>b = a + 32, so b[0] is the 33rd character written into a (index 32).</li><li>Indices: '0'–'9' = 0–9, 'A'–'V' = 10–31, 'w' = 32.</li><li>b now reads "wxyz" (followed by the \\0 from strcpy) → <b>wxyz</b>.</li><li>ASan would report heap-buffer-overflow on the strcpy line.</li></ol>`);

  c('t11', 'new', 'W9 Heap p6', 'What does this program print on the course setup (glibc, x86-64)? (decimal)',
`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    char *a = malloc(100);
    char *b = malloc(100);
    printf("%ld\\n", (long)(b - a));
    return 0;
}`, '112', ['112'],
`<ol><li>Chunk = request + metadata, padded to a multiple of 16.</li><li>100 + 8 = 108 → round up to 112 = 16 × 7.</li><li>Consecutive chunks are therefore <b>112</b> bytes apart (slide table: 100 B → 112 B).</li></ol>`);

  c('t11', 'new', 'THQ4 Q96 style', 'The output is <code>p1 lives = 0</code>, but p1-&gt;lives should be 3. Which ONE line should be removed so that p1-&gt;lives is 3? (line number)',
`1  #include <stdio.h>
2  #include <stdlib.h>
3
4  typedef struct { int lives; int score; } Player;
5
6  int main(void)
7  {
8      Player *p1 = malloc(sizeof(Player));
9      p1->lives = 3;
10     p1->score = 0;
11
12     Player *tmp = malloc(sizeof(Player));
13     tmp->lives = 1;
14
15     free(tmp);
16     free(p1);
17     Player *p2 = malloc(sizeof(Player));
18     p2->lives = 0;
19     p2->score = 100;
20
21     printf("p1 lives = %d\\n", p1->lives);
22     free(p2);
23     return 0;
24 }`, '16', ['16'],
`<ol><li>Line 16 frees p1, making it a <b>dangling pointer</b>; line 21 is a use-after-free.</li><li>glibc reuses the most recently freed chunk of that size first, so p2 (line 17) gets p1's old memory.</li><li>Line 18 writes 0 through p2 → p1-&gt;lives reads 0.</li><li>Remove line <b>16</b>: p1 stays valid and p2 gets tmp's chunk instead.</li></ol>`);

  /* ---------- T12 network ---------- */
  c('t12', 'new', 'THQ4 Q97 style', 'Study the netstat output. State the local port number of the first connection in the list that is established.',
`C:\\> netstat -n

Active Connections

  Proto  Local Address          Foreign Address        State
  TCP    127.0.0.1:49671        127.0.0.1:49672        TIME_WAIT
  TCP    192.168.1.23:51842     142.250.4.100:443      SYN_SENT
  TCP    192.168.1.23:58213     20.42.65.85:443        ESTABLISHED
  TCP    192.168.1.23:58219     52.96.12.34:443        ESTABLISHED`, '58213', ['58213'],
`<ol><li>Look at the State column for the first ESTABLISHED row.</li><li>Its Local Address is 192.168.1.23:<b>58213</b> (a dynamic port, ≥ 49,152; the remote port 443 is HTTPS).</li><li>SYN_SENT is still mid-handshake; TIME_WAIT is closing.</li></ol>`);

  c('t12', 'new', 'W9 Network p15 / THQ4 Q63', 'Fill in the blank: what Ack value does the server send? (decimal)',
`Client -> Server   SYN=1  Seq=4200
Server -> Client   SYN=1  ACK=1  Seq=7700  Ack=____
Client -> Server   ACK=1  Ack=7701`, '4201', ['4201'],
`<ol><li>Each side acknowledges the other's sequence number + 1.</li><li>Client Seq = 4200 → server Ack = <b>4201</b>.</li><li>(The client's Ack 7701 = server Seq 7700 + 1, as shown.)</li></ol>`);

  /* ---------- T13 crypto ---------- */
  c('t13', 'new', 'W10 TLS p8', 'Toy RSA: decrypt the ciphertext. (decimal)',
`n = 33, e = 7, d = 3      // public (n, e), private (n, d)
c = 29
m = c^d mod n = ?`, '2', ['2'],
`<ol><li>29² = 841; 841 mod 33: 33 × 25 = 825 → 16.</li><li>16 × 29 = 464; 464 mod 33: 33 × 14 = 462 → <b>2</b>.</li><li>Check: 2⁷ = 128, 128 mod 33 = 29 ✓.</li></ol>`);

  c('t13', 'new', 'W10 TLS p5', 'Encrypt with a Caesar cipher, key 3. (uppercase letters)',
`plaintext:  ZOO
key:        3 (shift forward, wrap Z -> C)`, 'CRR', ['crr'],
`<ol><li>Z → A → B → <b>C</b> (wraps around).</li><li>O → P → Q → <b>R</b>, twice.</li><li>Ciphertext <b>CRR</b>.</li></ol>`);

  /* ---------- T15 web basics ---------- */
  c('t15', 'new', 'THQ5 Q63-65 style', 'What names are displayed? Answer in display order, separated by commas.',
`CREATE TABLE students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  class_id INTEGER
);
INSERT INTO students (name, class_id) VALUES ('Mary Lim', 1);
INSERT INTO students (name, class_id) VALUES ('David Tan', 1);
INSERT INTO students (name, class_id) VALUES ('Siti Aisyah', 2);
INSERT INTO students (name, class_id) VALUES ('Bob Singh', 2);
UPDATE students SET class_id = 1 WHERE name = 'Bob Singh';
SELECT name FROM students WHERE class_id = 1;`, 'Mary Lim, David Tan, Bob Singh', ['marylim,davidtan,bobsingh', 'marylimdavidtanbobsingh'],
`<ol><li>UPDATE moves Bob Singh to class 1.</li><li>WHERE class_id = 1 now matches ids 1, 2 and 4.</li><li>Only the name column is selected, in insertion (id) order: <b>Mary Lim, David Tan, Bob Singh</b>.</li></ol>`);

  c('t15', 'new', 'W11 Web p8', 'What id is displayed? (decimal)',
`CREATE TABLE classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL
);
INSERT INTO classes (name) VALUES ('Care');
INSERT INTO classes (name) VALUES ('Diligence');
INSERT INTO classes (name) VALUES ('Kindness');
SELECT id FROM classes WHERE name = 'Kindness';`, '3', ['3'],
`<ol><li>AUTOINCREMENT assigns 1, 2, 3 in insertion order.</li><li>Kindness is the third row → <b>3</b>.</li></ol>`);

  c('t15', 'new', 'THQ5 Q26 style', 'After how many minutes does this session cookie expire? (decimal)',
`app.use(session({
  secret: 'change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: true, maxAge: 20 * 60 * 1000 }
}));`, '20', ['20'],
`<ol><li>maxAge is in milliseconds.</li><li>1000 ms = 1 s; × 60 = 1 minute; × 20 = <b>20 minutes</b>.</li></ol>`);

  /* ---------- T16 web weaknesses ---------- */
  c('t16', 'new', 'W12 Weaknesses p28', 'What string does the browser receive for the username? Give it exactly as sent.',
`function escapeHtml(s) {
  return s.replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
}
const username = '<script>';
res.send('Invalid user: ' + escapeHtml(username));`, '&lt;script&gt;', ['&lt;script&gt;'],
`<ol><li>&lt; becomes <code>&amp;lt;</code> and &gt; becomes <code>&amp;gt;</code>.</li><li>The browser shows the text "&lt;script&gt;" instead of starting a script → reflected XSS prevented.</li></ol>`);

  c('t16', 'new', 'W12 Weaknesses p24', 'An attacker enters the username below and the password <code>x</code>. Which user\'s row is returned? (username only)',
`const sql = "SELECT * FROM users WHERE username='" + u +
            "' AND password_hash='" + p + "'";

// u = admin' --
// p = x`, 'admin', ['admin'],
`<ol><li>The query becomes <code>SELECT * FROM users WHERE username='admin' --' AND password_hash='x'</code>.</li><li><code>--</code> comments out the rest of the line, so only username='admin' is checked.</li><li>The admin row is returned → logged in as <b>admin</b> without the password. Fix: parameterized queries + hashed passwords.</li></ol>`);
})();
