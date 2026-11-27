/* A4 reference sheet, Weeks 8-12 blocks (appended after the Weeks 1-6 blocks). Edit freely. */
window.SHEET += `
<div class="blk"><h4>W8 Stack errors</h4>
<ul><li>Frame low→high: rsp, locals, <b>saved rbp</b>, <b>return addr</b> (rbp+8). Stack grows ↓, heap ↑. <code>ulimit -s</code> = 8192 kB</li>
<li>VM low→high: code, globals, heap … stack. r-xp code, rw-p data/heap/stack</li>
<li>gdb: <code>info proc mappings</code> · <code>disas /m</code> (+C) · <code>disas /r</code> (bytes) · <code>x/gx $rbp-20</code> · <code>p &amp;arr[2]</code></li>
<li>String needs +1 for <code>\\0</code>. <code>scanf("%6s")</code> for char[7]. strncmp(a,b,n): ≤ n chars, stops at diff/\\0, no bounds check</li>
<li>Unsafe: gets strcpy strcat sprintf scanf("%s") → fgets strncpy snprintf scanf("%Ns") strncmp</li>
<li>Bugs: overflow (UB, ret-addr overwrite), <code>printf(s)</code> (%x leak), dangling (return &amp;local), unbounded recursion (no warning, segfault), uninit local (indeterminate)</li></ul></div>
<div class="blk"><h4>W8 Mitigation</h4>
<table><tr><th></th><th>ASan</th><th>UBSan</th><th>Valgrind</th></tr>
<tr><td>OOB stack/heap</td><td>V.good</td><td>Limited</td><td>Good</td></tr>
<tr><td>UAF</td><td>V.good</td><td>No</td><td>Good</td></tr>
<tr><td>Leaks</td><td>Limited</td><td>No</td><td>V.good</td></tr>
<tr><td>Signed ovf / ÷0</td><td>No</td><td><b>Yes</b></td><td>No</td></tr>
<tr><td>Uninit</td><td>No</td><td>No</td><td><b>V.good</b></td></tr></table>
<ul><li><code>-fsanitize=address</code> / <code>=undefined</code> · <code>valgrind ./p</code> (slow; perf for speed)</li>
<li>Canary: <code>mov %fs:0x28,%rax</code> (64 48 8B 04 25 28 00 00 00) → −8(%rbp); checked on return. Min input = buf_off − canary_off + 1 (22−8+1 = 15)</li>
<li>NX: only code, libc, vDSO exec. Doesn't stop ret2libc / ROP (gadgets end in ret)</li>
<li>ASLR: stack, heap, libs. PIE: code + globals. Fixed code + moving stack = No PIE, ASLR</li>
<li>Leak + long-running program defeats ASLR</li></ul></div>
<div class="blk"><h4>W9 Heap errors</h4>
<ul><li>Chunk = req + 8 → round up to 16, min 32: 1→32, 10→32, 100→112, 1000→1008</li>
<li>uint8_t wraps mod 256: 300 → 44 → small buffer → overflow</li>
<li>Heap overflow → adjacent chunk (a,b 32 apart: b = a[32…])</li>
<li>free(p): p dangling. UAF: A alloc → free → B reuses → stale write hits B</li>
<li>Double free: glibc aborts (no line); ASan gives line. ASan + high coverage</li>
<li>Spraying: many fake objects w/ callback → UAF calls attacker fn. NX kills NOP sleds, not fake fn ptrs. Limit alloc size/count</li></ul></div>
<div class="blk"><h4>W9 Network</h4>
<ul><li>CIA + Authn (who) / Authz (what) / Accountability (logs) / Non-repudiation (signature)</li>
<li>Integrity ← hash, signature, MAC, validation · Availability ← redundancy, backups</li>
<li>OSI: 7 App (HTTP DNS; SQLi XSS) · 6 Pres (X.509 JSON) · 5 Session (hijack) · 4 Transport (TCP UDP; SYN flood, port scan) · 3 Network (IP; spoofing) · 2 Data link (ARP MAC; poisoning) · 1 Physical</li>
<li>Ports 16-bit = 65,536: 0–1023 well-known (22 SSH, 53 DNS, 80, 443) · 1024–49151 registered · 49152–65535 dynamic</li>
<li>Setup: DNS → ARP → TCP 3-way → TLS → HTTP req → resp → close</li>
<li>DNS: cache → query server. A=IPv4 AAAA=IPv6 MX=mail. ARP: cache → <b>broadcast</b> → reply → cache</li>
<li>SYN Seq x → SYN-ACK Seq y Ack x+1 → ACK y+1</li>
<li>HTTP 1xx info 2xx ok 3xx redirect 4xx client 5xx server · <code>ss -lntup</code></li></ul></div>
<div class="blk"><h4>W10 Crypto / certs</h4>
<ul><li>Kerckhoffs: algorithm public, key secret. Caesar 3: HOW→KRZ</li>
<li>RSA: n = p×q (factoring hard, 2048-bit). c = m<sup>e</sup> mod n, m = c<sup>d</sup> mod n. Encrypt with receiver's public; <b>sign with own private</b>, verify with sender's public</li>
<li>Hash: one-way, deterministic, fixed (SHA-256 = 256 bit), collision-resistant, avalanche. x mod 10 = last digit</li>
<li>Verify: h2 = hash(msg), h3 = pub(sig); equal → integrity + authentication</li>
<li>Cert: public key + holder info + CA signature. CSR: public key, domain, org. Browser checks root store. Max 397 days. TLS 1.3 current</li>
<li><code>genrsa -out server.key 2048</code> · <code>req -new -x509 -key server.key -out server.crt -days 365</code> · <code>x509 -in server.crt -text -noout</code> · <code>s_server -cert … -key … -accept 4433</code> · <code>s_client -connect localhost:4433 -CAfile server.crt</code> → Verify return code 0 (ok)</li></ul></div>
<div class="blk"><h4>W10 TLS handshake</h4>
<ul><li>Goals: authentication + key agreement. Session key = symmetric (AES-256, ChaCha20), new per session (asym is expensive)</li>
<li>1 ClientHello (supported ver/ciphers, client random, C) 2 ServerHello (<b>selected</b> ver/cipher, server random, S) 3 Certificate 4 K = c·S = s·C (ECDHE) 5 session keys (randoms + K) 6 Client finished 7 Server finished</li>
<li>Encrypted after: passwords, cookies, pages. Clear: IPs, ports, DNS</li>
<li>Wireshark (Npcap): <code>dns arp tcp http</code> · <code>ip.addr == 8.8.8.8</code> · <code>tcp.port == 443</code> · <code>tls.handshake</code> · <code>tcp.stream eq 0</code></li>
<li>Node.js: V8, event-driven non-blocking, npm. <code>https.createServer({key, cert})</code>. Self-signed → "Not secure"</li></ul></div>
<div class="blk"><h4>W11 Web app</h4>
<ul><li>CRUD. <code>SELECT * FROM t;</code> · INSERT · <code>UPDATE t SET … WHERE …</code> · DELETE. SQLite = file-based C lib</li>
<li>PK AUTOINCREMENT → 1,2,3. FK user_id REFERENCES users(id). Crow's foot ||—o&lt; = one-to-zero/many</li>
<li>npm install → node_modules/ + package.json. JSON = key-value text. bcrypt hash, bcrypt.compare</li>
<li>express-session → req.session; cookie <code>secure:true</code> = HTTPS only; maxAge ms (45*60*1000 = 45 min)</li>
<li>requireLogin guards /home /read /insert; /logout: destroy + clearCookie + redirect</li></ul></div>
<div class="blk"><h4>W12 Weaknesses + AI</h4>
<ul><li>OWASP 2025: A01 Broken Access Control, A02 Misconfig, A05 Injection (SQLi, XSS)</li>
<li>MITM: HTTPS proxy L7, DNS spoof L7, ARP poison L2. ZAP = L7 MITM, needs Java; manual login before Active Scan; own browser needs ZAP root CA</li>
<li>Access ctrl fix: <code>WHERE id=? AND user_id=session</code>. SQLi <code>admin' --</code> → param. queries + hashes. XSS → escapeHtml. Misconfig: route missing requireLogin</li>
<li>Prompt injection: direct (typed) / indirect (in content read). Key in server <code>.env</code>, never client JS. Prompt = instructions + user's own rows (JSON.stringify) + user prompt. Retry 503/429</li></ul></div>`;
