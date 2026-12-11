---
title: "From Schematic to S-Parameters: Nodal-Admittance Analysis, Wave-Source Extraction and Microstrip Models for Interactive RF Filter Design"
title_tr: "Şematikten S-Parametrelerine: İnteraktif RF Filtre Tasarımı için Nodal Admitans Analizi, Dalga-Kaynağı Yöntemi ve Mikroşerit Modelleri"
date: 2026-12-12
excerpt: A schematic-based RF filter simulator that runs entirely in your browser — build or synthesize filters, sweep S-parameters live, and read the mathematics behind every step, validated against the original Python solver.
excerpt_tr: Tamamen tarayıcında çalışan, şematik tabanlı bir RF filtre simülatörü — filtre kur ya da sentezle, S-parametrelerini canlı tara ve her adımın arkasındaki matematiği oku; orijinal Python çözücüyle doğrulandı.
tags: [RF Engineering, Filter Design, Signal Processing, JavaScript]
---

<div data-lang="en">

<div class="callout callout-math">
<div class="callout-title">Abstract</div>
We describe a browser port of <i>RF Filter Designer</i>, a schematic-driven S-parameter simulator originally written in Python and Qt. The solver converts a drawn schematic into a netlist with a union–find structure, assembles a nodal-admittance matrix from element “stamps” (lumped R, L, C; transmission lines and microstrip through an ABCD→Y conversion; stubs as shunt admittances), and extracts the scattering matrix with the wave-source method. A synthesis module generates Butterworth and Chebyshev low-pass, high-pass and band-pass ladder filters from prototype g-values, and a Hammerstad–Jensen model supports microstrip design. Against the original Python implementation the port agrees to better than 10<sup>−12</sup> in S on 353 random circuits, and a 501-point sweep of a three-node filter takes a few milliseconds. The tool is embedded below: edit a circuit, change a value or synthesize a filter, and the frequency response and Smith chart update live. The article derives every stage and works through numerical examples.
<br><br>
<b>Keywords:</b> S-parameters · modified nodal analysis · filter synthesis · microstrip · Smith chart
</div>

## 1. Introduction

<p>Designing an RF filter means answering one question many times: <i>given this arrangement of inductors, capacitors and transmission lines, how much of the signal gets through at each frequency?</i> Commercial tools such as Keysight ADS answer it with a schematic editor feeding a circuit simulator. <b>RF Filter Designer</b> is a deliberately small version of that workflow — a drag-and-drop schematic editor, an S-parameter solver and ADS-style plots. I first wrote it as a Python/Qt desktop application; this article presents its browser port and, more importantly, explains the mathematics behind each stage.</p>

<div class="chart-card">
<h4>The original desktop application (Python, PySide6, scikit-rf, pyqtgraph)</h4>
<img src="assets/rf-filter-designer/figs/desktop-schematic.png" alt="Screenshot of the desktop schematic editor showing a third-order LC low-pass filter between two ports, with a component palette on the left and a properties panel on the right.">
<img src="assets/rf-filter-designer/figs/desktop-data-display.png" alt="Screenshot of the desktop Data Display window with an S21 magnitude plot of a low-pass filter and an S11 Smith chart." style="margin-top:12px">
<p class="chart-caption">Top: schematic editor with a 3rd-order Butterworth low-pass. Bottom: the “Data Display” window — |S₂₁| in dB and S₁₁ on a Smith chart. Source: <a href="https://github.com/ahmetcevdetbulbul/rf-filter-designer" target="_blank" rel="noopener">github.com/ahmetcevdetbulbul/rf-filter-designer</a>.</p>
</div>

<p>The contributions of this write-up are: (i) a faithful JavaScript port of the Qt-independent core — netlist extraction, nodal-admittance solver and microstrip models — validated against the Python original; (ii) a filter-synthesis module (Butterworth/Chebyshev; low-pass, high-pass, band-pass) with a schematic generator; (iii) an interactive web editor with live plots; and (iv) derivations, with worked numerical examples, of every step from <i>drawing</i> to <i>S-parameters</i>.</p>

<div class="callout callout-tip">
<div class="callout-title">Try it</div>
1. Pick an <strong>example circuit</strong> or open the <strong>Filter wizard</strong> to synthesize one (type, order, cutoff).<br>
2. Click a part and change its <strong>value</strong> in the Properties panel — the plots update as you type.<br>
3. Drag parts in from the palette, wire pins by dragging from one pin to another (drop on a wire to branch).<br>
4. <strong>Hover</strong> a plot to read values, <strong>click</strong> to pin a marker; switch a plot to <em>Smith chart</em>, <em>phase</em>, <em>VSWR</em> or <em>group delay</em>.
</div>

</div>

<div data-lang="tr">

<div class="callout callout-math">
<div class="callout-title">Özet (Abstract)</div>
Python ve Qt ile yazılmış, şematik tabanlı bir S-parametre simülatörü olan <i>RF Filter Designer</i>'ın tarayıcı portunu anlatıyoruz. Çözücü, çizilen şematiği Union-Find yapısıyla bir netlist'e çevirir; eleman "damgalarından" (toplu R, L, C; iletim hatları ve mikroşerit için ABCD→Y dönüşümü; stub'lar için şönt admitans) nodal admitans matrisini kurar ve saçılma matrisini dalga-kaynağı yöntemiyle çıkarır. Bir sentez modülü, prototip g-değerlerinden Butterworth ve Chebyshev alçak-, yüksek- ve bant-geçiren merdiven filtreleri üretir; Hammerstad–Jensen modeli mikroşerit tasarımını destekler. Orijinal Python uygulamasına karşı, port 353 rastgele devrede S'de 10<sup>−12</sup>'den iyi uyuşur ve üç düğümlü bir filtrenin 501 noktalık taraması birkaç milisaniye sürer. Araç aşağıya gömülüdür: devreyi düzenle, bir değeri değiştir ya da filtre sentezle; frekans yanıtı ve Smith chart canlı güncellenir. Yazı her aşamayı türetir ve sayısal örneklerle çalışır.
<br><br>
<b>Anahtar sözcükler:</b> S-parametreleri · modifiye nodal analiz · filtre sentezi · mikroşerit · Smith chart
</div>

## 1. Giriş

<p>Bir RF filtresi tasarlamak, aynı soruyu defalarca yanıtlamak demektir: <i>bobinlerin, kondansatörlerin ve iletim hatlarının bu düzeninde sinyalin ne kadarı hangi frekansta geçiyor?</i> Keysight ADS gibi ticari araçlar bunu, bir devre simülatörünü besleyen şematik editörüyle yanıtlar. <b>RF Filter Designer</b>, bu iş akışının bilerek küçük tutulmuş bir sürümüdür: sürükle-bırak şematik editörü, S-parametre çözücü ve ADS tarzı grafikler. Önce Python/Qt masaüstü uygulaması olarak yazdım; bu yazı tarayıcı portunu ve — daha önemlisi — her aşamanın arkasındaki matematiği anlatıyor.</p>

<div class="chart-card">
<h4>Orijinal masaüstü uygulaması (Python, PySide6, scikit-rf, pyqtgraph)</h4>
<img src="assets/rf-filter-designer/figs/desktop-schematic.png" alt="Masaüstü şematik editörünün ekran görüntüsü: iki port arasında 3. derece LC alçak geçiren filtre, solda bileşen paleti, sağda özellikler paneli.">
<img src="assets/rf-filter-designer/figs/desktop-data-display.png" alt="Masaüstü Data Display penceresinin ekran görüntüsü: alçak geçiren filtrenin S21 genlik grafiği ve S11 Smith chart." style="margin-top:12px">
<p class="chart-caption">Üstte: 3. derece Butterworth alçak geçiren filtreyle şematik editörü. Altta: “Data Display” penceresi — dB cinsinden |S₂₁| ve Smith chart üzerinde S₁₁. Kaynak: <a href="https://github.com/ahmetcevdetbulbul/rf-filter-designer" target="_blank" rel="noopener">github.com/ahmetcevdetbulbul/rf-filter-designer</a>.</p>
</div>

<p>Bu yazının katkıları: (i) Qt'den bağımsız çekirdeğin — netlist çıkarımı, nodal admitans çözücü ve mikroşerit modelleri — Python orijinaline karşı doğrulanmış, sadık bir JavaScript portu; (ii) şematik üreticisi olan bir filtre sentez modülü (Butterworth/Chebyshev; alçak-, yüksek-, bant-geçiren); (iii) canlı grafikli interaktif bir web editörü; (iv) <i>çizimden</i> <i>S-parametrelerine</i> her adımın, çözülmüş sayısal örneklerle türetilmesi.</p>

<div class="callout callout-tip">
<div class="callout-title">Dene</div>
1. Bir <strong>örnek devre</strong> seç ya da <strong>Filtre sihirbazı</strong> ile sentezle (tür, derece, kesim frekansı).<br>
2. Bir parçaya tıkla ve Özellikler panelinde <strong>değerini</strong> değiştir — yazarken grafikler güncellenir.<br>
3. Paletten parça sürükle, pinden pine sürükleyerek kablola (bir kablonun üzerine bırakırsan dallanır).<br>
4. Bir grafiğin üzerine <strong>gel</strong> ve değerleri oku, <strong>tıkla</strong> ve işaretçi bırak; grafiği <em>Smith chart</em>, <em>faz</em>, <em>VSWR</em> ya da <em>grup gecikmesine</em> çevir.
</div>

</div>

<div class="demo-embed">
<iframe data-demo-src="assets/rf-filter-designer/designer.html" title="RF Filter Designer"></iframe>
</div>

<div data-lang="en">

<table>
<thead><tr><th>Element</th><th>What it does</th></tr></thead>
<tbody>
<tr><td><strong>Example circuit / Filter wizard</strong></td><td>Loads a ready-made filter, or synthesizes a Butterworth/Chebyshev low-pass, high-pass or band-pass ladder from order, cutoff and Z<sub>0</sub> (element values are shown before you generate).</td></tr>
<tr><td><strong>Palette, canvas</strong></td><td>R, L, C, ports, ground, transmission line (TLIN), microstrip line (MLIN), width step, open/short stubs, tee/cross. Drag to place; <kbd>R</kbd> rotates, <kbd>D</kbd> duplicates, <kbd>Del</kbd> deletes, <kbd>Ctrl+Z/Y</kbd> undo/redo.</td></tr>
<tr><td><strong>Properties</strong></td><td>Value and unit; microstrip width, length, substrate ε<sub>r</sub>, h, tan δ with the computed Z<sub>0</sub>, ε<sub>eff</sub> and electrical length, and a “set W for Z<sub>0</sub> =” helper.</td></tr>
<tr><td><strong>Results</strong></td><td>S<sub>11</sub>/S<sub>21</sub>/S<sub>12</sub>/S<sub>22</sub> as dB, phase, VSWR, group delay or Smith chart; automatic measurements (peak, −3 dB points, notch, return loss).</td></tr>
<tr><td><strong>File</strong></td><td>Save/open the project (.json), export a Touchstone file (.sNp) or the schematic (.svg). The circuit is also autosaved in your browser.</td></tr>
</tbody>
</table>

## 2. Background: scattering parameters and the Smith chart

<p>At RF, voltages and currents on a line are awkward to measure, so a network is described by <i>waves</i>. At port $k$ with reference impedance $Z_{0,k}$ the incident and reflected power waves are</p>

<div class="eq">
$$a_k=\frac{V_k+Z_{0,k}I_k}{2\sqrt{Z_{0,k}}},\qquad b_k=\frac{V_k-Z_{0,k}I_k}{2\sqrt{Z_{0,k}}},\qquad \mathbf b=\mathbf S\,\mathbf a$$
</div>

<p>so that $|a_k|^2$ and $|b_k|^2$ are powers, and the scattering matrix has the meaning $S_{ki}=b_k/a_i$ with every other port terminated in its $Z_{0}$ ($a_j=0$ for $j\ne i$). For a filter between two ports, $S_{21}$ is the transmission and $S_{11}$ the reflection seen at the input. The quantities plotted by the tool follow directly:</p>

<div class="eq">
$$\mathrm{IL}=-20\log_{10}|S_{21}|,\qquad \mathrm{RL}=-20\log_{10}|S_{11}|,\qquad \mathrm{VSWR}=\frac{1+|S_{11}|}{1-|S_{11}|},\qquad \tau_g=-\frac{d\varphi}{d\omega},\ \ \varphi=\arg S_{21}$$
</div>

<p>For a lossless two-port, energy conservation requires $|S_{11}|^2+|S_{21}|^2=1$ — a useful sanity check we will meet again in §4. The <b>Smith chart</b> is the complex plane of the reflection coefficient $\Gamma=S_{11}$ with the impedance grid drawn on top of it. With the normalised impedance $z=Z/Z_0=r+jx$,</p>

<div class="eq">
$$\Gamma=\frac{z-1}{z+1},\qquad z=\frac{1+\Gamma}{1-\Gamma}$$
</div>

<p>maps the right half-plane $r\ge0$ onto the unit disc: the centre is a perfect match, the left edge a short circuit, the right edge an open circuit, the upper half inductive and the lower half capacitive.</p>

<div class="chart-card">
<h4>Reading the Smith chart</h4>
<img src="assets/rf-filter-designer/figs/fig-smith-en.svg" alt="A Smith chart with the short circuit at the left edge, the open circuit at the right edge, the matched point at the centre, and two example impedances z = 1 ± j1 with their reflection coefficients; a list on the right explains how to read it.">
<p class="chart-caption">Constant-resistance circles and constant-reactance arcs. The point $z=1+j1$ maps to $\Gamma=0.2+j0.4$, i.e. $|\Gamma|=0.447$, VSWR = 2.62, return loss 7.0 dB.</p>
</div>

## 3. From schematic to netlist

<p>A schematic is a list of components with pins and a list of wires. Electrically, only one thing matters: <i>which pins share a node</i>. Each pin starts in its own set; every wire merges the sets of its two pins. This is the classic <b>union–find</b> (disjoint-set) structure, which processes $m$ wires in nearly linear time. Three extra rules complete the picture: all <b>ground</b> pins are merged into one set that becomes <b>node 0</b>; the pins of ideal junctions (tee, cross, width step) are merged with each other; and a wire dropped onto another wire connects to that wire's end pin (so branching needs no extra part).</p>

```js
// rf-core.js — buildNetlist (excerpt)
for (const w of wires) union(key(w.item_a, w.pin_a), key(w.item_b, w.pin_b));   // a wire merges two pins
groundPins.slice(1).forEach((g) => union(groundPins[0], g));                    // all grounds are one node
rootToNode.set(find(groundPins[0]), 0);                                         // ground root -> node 0
```

<div class="chart-card">
<h4>Pins → nodes on a 3rd-order low-pass</h4>
<img src="assets/rf-filter-designer/figs/fig-netlist-en.svg" alt="A ladder schematic with two ports, two inductors and a shunt capacitor to ground. Wires are coloured by electrical node, and a table lists which pins belong to nodes 0 to 3.">
<p class="chart-caption">Six components give three non-ground nodes plus the ground node. The netlist step also reports problems — a dangling pin (a node with a single pin), several ports on one node, a port shorted to ground — before any simulation runs.</p>
</div>

## 4. Nodal-admittance analysis

<p>With $n$ non-ground nodes, Kirchhoff's current law at every node gives a linear system for the node voltages, written for each frequency $\omega$ as</p>

<div class="eq">
$$\mathbf Y(\omega)\,\mathbf V=\mathbf I$$
</div>

<p>The key idea (the same used by SPICE-style “modified nodal analysis”) is that <i>every element adds its own admittance into a few matrix cells</i>. A two-terminal element with admittance $y$ between nodes $a$ and $b$ contributes</p>

<div class="eq">
$$Y_{aa}\mathrel{+}=y,\qquad Y_{bb}\mathrel{+}=y,\qquad Y_{ab}\mathrel{-}=y,\qquad Y_{ba}\mathrel{-}=y$$
</div>

<table>
<thead><tr><th>Element</th><th>Admittance y(ω)</th></tr></thead>
<tbody>
<tr><td>Resistor R</td><td>$1/R$</td></tr>
<tr><td>Inductor L</td><td>$\dfrac{1}{j\omega L}$</td></tr>
<tr><td>Capacitor C</td><td>$j\omega C$</td></tr>
</tbody>
</table>

<div class="chart-card">
<h4>Stamping a two-terminal element</h4>
<img src="assets/rf-filter-designer/figs/fig-stamp-en.svg" alt="A two-terminal element between nodes a and b next to a 5 by 5 matrix whose four cells (a,a), (a,b), (b,a), (b,b) are highlighted with +y, minus y, minus y, +y.">
<p class="chart-caption">Because stamps simply add up, series chains, parallel branches and bridged networks all use the same code — no ABCD-matrix multiplication order to worry about. A pin on ground drops its row and column.</p>
</div>

<p><b>Distributed elements.</b> A transmission line of length $\ell$, characteristic impedance $Z_0$ and propagation constant $\gamma=\alpha+j\beta$ is a two-port described by its ABCD matrix, which is converted to admittance parameters and stamped like any other two-port:</p>

<div class="eq">
$$\begin{bmatrix}A&B\\C&D\end{bmatrix}=\begin{bmatrix}\cosh\gamma\ell & Z_0\sinh\gamma\ell\\ \sinh(\gamma\ell)/Z_0 & \cosh\gamma\ell\end{bmatrix},\qquad Y_{11}=\frac{D}{B},\quad Y_{12}=\frac{BC-AD}{B},\quad Y_{21}=-\frac1B,\quad Y_{22}=\frac{A}{B}$$
</div>

<p>A one-port <b>stub</b> is simply a shunt admittance at its node, with $Y_{\text{in}}=\tanh(\gamma\ell)/Z_0$ when open-circuited and $Y_{\text{in}}=1/\bigl(Z_0\tanh\gamma\ell\bigr)$ when shorted (§7).</p>

<h3>Worked example: the 3rd-order Butterworth low-pass at f<sub>c</sub></h3>

<p>The default circuit is a series-L, shunt-C, series-L ladder between two 50 Ω ports with $L_1=L_2=7.9577$ nH and $C_1=6.3662$ pF (derived in §6). It has three non-ground nodes: the two port nodes and the middle node. At $f_c=1$ GHz the element admittances are $y_L=1/(j\omega_cL)=-j0.02$ S, $y_C=j\omega_cC=+j0.04$ S and each port termination is $1/Z_0=0.02$ S, so</p>

<div class="eq">
$$\mathbf Y(\omega_c)=\begin{bmatrix}\tfrac1{Z_0}+y_L & -y_L & 0\\ -y_L & 2y_L+y_C & -y_L\\ 0 & -y_L & y_L+\tfrac1{Z_0}\end{bmatrix}=\begin{bmatrix}0.02-j0.02 & +j0.02 & 0\\ +j0.02 & 0 & +j0.02\\ 0 & +j0.02 & 0.02-j0.02\end{bmatrix}\ \mathrm{S}$$
</div>

<p>(the middle diagonal element vanishes because the two inductors and the capacitor resonate exactly at the cutoff). Exciting port 1 with $\mathbf I=(2/\sqrt{50},0,0)^{T}$ (§5), the second row gives $V_3=-V_1$, the third gives $V_2=-(1+j)V_1$, and the first gives $V_1=\dfrac{2/\sqrt{50}}{0.04\,(1-j)}$. Therefore</p>

<div class="eq">
$$S_{21}=\frac{V_3}{\sqrt{50}}=-\frac{1}{1-j}=-0.5-j0.5,\qquad S_{11}=\frac{V_1}{\sqrt{50}}-1=\frac{1}{1-j}-1=-0.5+j0.5$$
</div>

<p>so $|S_{21}|=1/\sqrt2$, i.e. <b>−3.0103 dB</b> — exactly the cutoff definition — and $|S_{11}|^2+|S_{21}|^2=0.5+0.5=1$ as energy conservation demands. These are the numbers the solver prints for this circuit.</p>

## 5. Extracting S-parameters: the wave-source method

<p>Port $k$ is modelled as a Thévenin source $V_{s,k}$ in series with $Z_{0,k}$. From $V=\sqrt{Z_0}\,(a+b)$ and $I=(a-b)/\sqrt{Z_0}$, a source of $V_s=2\sqrt{Z_{0}}\,a$ launches an incident wave $a$. Its Norton equivalent is a current $V_s/Z_{0}=2a/\sqrt{Z_{0}}$ into the port node, in parallel with a conductance $1/Z_{0}$. Hence, for a unit wave $a_i=1$ at port $i$ and nothing at the others,</p>

<div class="eq">
$$\Bigl[\mathbf Y+\operatorname{diag}\bigl(1/Z_{0,k}\bigr)\Bigr]\mathbf V^{(i)}=\frac{2}{\sqrt{Z_{0,i}}}\,\mathbf e_i,\qquad S_{ki}=\frac{V^{(i)}_k}{\sqrt{Z_{0,k}}}-\delta_{ki}$$
</div>

<div class="chart-card">
<h4>One excitation gives one column of S</h4>
<img src="assets/rf-filter-designer/figs/fig-wave-en.svg" alt="Three boxes in a row: port 1 as a Thevenin source, the network, and port 2 as a termination, with arrows for the incident wave a1 equals 1, the reflected wave b1 equal to S11 and the transmitted wave b2 equal to S21. Below are the three steps: inject, solve, read.">
<p class="chart-caption">The matrix $\mathbf Y+\operatorname{diag}(1/Z_0)$ is factored (LU with partial pivoting) once per frequency; each port then costs only a forward/back substitution. Repeating over all ports and frequencies yields the full $\mathbf S(\omega)$.</p>
</div>

```js
// rf-core.js — solveS (excerpt): one LU per frequency, one excitation per port
const piv = luFactor(Yre, Yim, n);
for (let i = 0; i < nPorts; i++) {
  bre[nodeIndex.get(portNode[i])] = 2 / Math.sqrt(portZ0[i]);          // I_i = 2/√Z0
  luSolve(Yre, Yim, n, piv, bre, bim);                                 // V = Y⁻¹ I
  for (let k = 0; k < nPorts; k++)                                     // b_k = V_k/√Z0k − a_k
    S[k][i] = [vr(k) / Math.sqrt(portZ0[k]) - (k === i ? 1 : 0), vi(k) / Math.sqrt(portZ0[k])];
}
```

<p>Sanity checks that hold by construction: a transmission line whose $Z_0$ equals the port impedance has $S_{11}=0$ and $|S_{21}|=1$ at every length; every reciprocal network has $S_{21}=S_{12}$; and a lossless network obeys $|S_{11}|^2+|S_{21}|^2=1$ (all three are part of the test suite, §8).</p>

## 6. Filter synthesis from prototypes

### 6.1 The low-pass prototype

<p>Classical filter design starts from a normalised low-pass ladder — source resistance 1 Ω, cutoff $\omega=1$ rad/s, alternating series inductors and shunt capacitors $g_1,g_2,\dots,g_n$, load $g_{n+1}$. The element values $g_k$ fix the shape of the response. For the <b>Butterworth</b> (maximally flat) response</p>

<div class="eq">
$$|S_{21}|^2=\frac{1}{1+(\omega/\omega_c)^{2n}},\qquad g_k=2\sin\frac{(2k-1)\pi}{2n},\quad g_{n+1}=1$$
</div>

<p>and for the <b>Chebyshev</b> (equiripple) response with passband ripple $L_{Ar}$ dB, with $T_n$ the Chebyshev polynomial and $\varepsilon=\sqrt{10^{L_{Ar}/10}-1}$,</p>

<div class="eq">
$$|S_{21}|^2=\frac{1}{1+\varepsilon^2T_n^2(\omega/\omega_c)},\qquad \beta=\ln\coth\frac{L_{Ar}}{17.3718},\quad \gamma=\sinh\frac{\beta}{2n},\quad a_k=\sin\frac{(2k-1)\pi}{2n},\quad b_k=\gamma^2+\sin^2\frac{k\pi}{n}$$
$$g_1=\frac{2a_1}{\gamma},\qquad g_k=\frac{4a_{k-1}a_k}{b_{k-1}g_{k-1}}\ \ (k=2,\dots,n),\qquad g_{n+1}=\begin{cases}1 & n\ \text{odd}\\ \coth^2(\beta/4) & n\ \text{even}\end{cases}$$
</div>

<p>(the code checks these against the published tables to four decimals: e.g. 0.5 dB, $n=3$ gives 1.5963, 1.0967, 1.5963, 1). For <b>even</b> Chebyshev orders $g_{n+1}\ne1$, so the load must be $R_L=g_{n+1}Z_0$ — the wizard sets Port 2 accordingly (99.2 Ω for $n=4$, 0.5 dB).</p>

### 6.2 Scaling and frequency transformations

<p>A prototype becomes a real filter by two substitutions: impedance scaling by $Z_0$ and frequency scaling by $\omega_c$. The same ladder also gives a <b>high-pass</b> ($\omega\to\omega_c/\omega$, which swaps inductors for capacitors) and a <b>band-pass</b> ($\omega\to\frac{1}{\Delta}\bigl(\frac{\omega}{\omega_0}-\frac{\omega_0}{\omega}\bigr)$, which turns every element into a resonator).</p>

<div class="chart-card">
<h4>Element values for the three responses</h4>
<img src="assets/rf-filter-designer/figs/fig-transform-en.svg" alt="A table of circuit branches: low-pass uses series inductors and shunt capacitors; high-pass uses series capacitors and shunt inductors; band-pass uses a series L-C pair in the series branch and a parallel L-C pair in the shunt branch, each with its element formula.">
<p class="chart-caption">$\omega_c=2\pi f_c$ for low/high-pass; for band-pass $\omega_0=2\pi\sqrt{f_1f_2}$ and the fractional bandwidth is $\Delta=(f_2-f_1)/f_0$. A band-pass resonator is tuned to $f_0$ by construction.</p>
</div>

### 6.3 Worked example

<p>3rd-order Butterworth, $f_c=1$ GHz, $Z_0=50\ \Omega$: $g=(1,\,2,\,1)$, hence</p>

<div class="eq">
$$L_1=L_3=\frac{g_1Z_0}{2\pi f_c}=\frac{50}{2\pi\cdot10^{9}}=7.9577\ \text{nH},\qquad C_2=\frac{g_2}{2\pi f_cZ_0}=\frac{2}{2\pi\cdot10^{9}\cdot50}=6.3662\ \text{pF}$$
</div>

<p>These are the values in the default circuit. Its response — and S<sub>11</sub> on the Smith chart, which spirals from the centre (matched at low frequency) out to the rim (total reflection in the stopband) — is shown below. At $2f_c$ the attenuation is already 18.1 dB, and the asymptotic slope is $20n=60$ dB per decade.</p>

<div class="chart-card">
<h4>3rd-order Butterworth low-pass, as computed by the solver</h4>
<img src="assets/rf-filter-designer/figs/fig-example-en.svg" alt="Left: |S21| and |S11| in dB for a third-order Butterworth low-pass filter from 0 to 5 GHz, with the minus 3 dB point at 1 GHz. Right: the S11 trace on a Smith chart, starting near the centre at 10 MHz and spiralling to the rim at 5 GHz.">
<p class="chart-caption">$|S_{21}|$ crosses −3.01 dB exactly at 1 GHz; $|S_{11}|$ is below −60 dB deep in the passband and approaches 0 dB in the stopband (it is clipped at the bottom of the axis).</p>
</div>

### 6.4 Butterworth versus Chebyshev: choosing the order

<p>Given a required attenuation $L_{As}$ at a frequency $\omega_s$, the minimum orders are</p>

<div class="eq">
$$n_{\text{Butt}}\ \ge\ \frac{\log\bigl(10^{L_{As}/10}-1\bigr)}{2\log(\omega_s/\omega_c)},\qquad n_{\text{Cheb}}\ \ge\ \frac{\cosh^{-1}\sqrt{\dfrac{10^{L_{As}/10}-1}{10^{L_{Ar}/10}-1}}}{\cosh^{-1}(\omega_s/\omega_c)}$$
</div>

<p>For 40 dB at $2f_c$: Butterworth needs $n\ge6.64\to7$, while a 0.5 dB Chebyshev needs only $n\ge4.82\to5$. Checking with the solver: Butterworth $n=6$ gives −36.1 dB (fails) and $n=7$ gives −42.1 dB; Chebyshev $n=4$ gives −30.6 dB (fails) and $n=5$ gives −42.0 dB. The price of the steeper skirt is passband ripple and a less linear phase (more group-delay variation), so the choice is a trade-off.</p>

<div class="chart-card">
<h4>Rolloff versus order</h4>
<img src="assets/rf-filter-designer/figs/fig-responses-en.svg" alt="Two panels of |S21| in dB against f over fc from 0 to 3. Left: Butterworth responses of order 2, 3, 5 and 7 falling smoothly. Right: Chebyshev 0.5 dB responses of order 3, 5 and 7, which fall faster and have a small passband ripple.">
<p class="chart-caption">Chebyshev cutoff $f_c$ is the edge of the ripple band (−0.5 dB), not the −3 dB point. Try the same orders in the Filter wizard.</p>
</div>

<p>A <b>band-pass</b> from the same prototype: with $f_1=0.9$ GHz, $f_2=1.1$ GHz, $n=3$ the centre is $f_0=0.99499$ GHz and $\Delta=0.20101$. The series branches become $L=39.789$ nH in series with $C=0.6431$ pF, and the shunt branch becomes $C=31.831$ pF in parallel with $L=0.8038$ nH. The solver confirms −3.01 dB at exactly 0.9 and 1.1 GHz.</p>

## 7. Distributed elements and microstrip

### 7.1 The quarter-wave transformer

<p>A line of length $\ell=\lambda/4$ inverts impedance, $Z_{\text{in}}=Z_T^2/Z_L$, so a section with $Z_T=\sqrt{Z_0Z_L}$ matches $Z_0$ to $Z_L$ at one frequency. For 50 Ω to 100 Ω: $Z_T=70.711\ \Omega$ and $\ell=37.474$ mm (ε<sub>eff</sub> = 1) at 2 GHz. The solver returns $S_{11}=-106.7$ dB at 2 GHz (a numerical zero) and −12.3 dB at 1 GHz and 3 GHz, where the line is $\lambda/8$ and $3\lambda/8$ long — the bandwidth limitation of a single section. It is the last item in the example list.</p>

### 7.2 Microstrip: Hammerstad–Jensen

<p>For a strip of width $W$ on a substrate of height $h$ and relative permittivity $\varepsilon_r$, let $u=W/h$. The closed-form model gives the <b>effective permittivity</b> and characteristic impedance:</p>

<div class="eq">
$$u\le1:\quad \varepsilon_{\text{eff}}=\frac{\varepsilon_r+1}{2}+\frac{\varepsilon_r-1}{2}\Bigl[\bigl(1+\tfrac{12}{u}\bigr)^{-1/2}+0.04(1-u)^2\Bigr],\qquad Z_0=\frac{60}{\sqrt{\varepsilon_{\text{eff}}}}\ln\Bigl(\frac{8}{u}+\frac{u}{4}\Bigr)$$
$$u>1:\quad \varepsilon_{\text{eff}}=\frac{\varepsilon_r+1}{2}+\frac{\varepsilon_r-1}{2}\bigl(1+\tfrac{12}{u}\bigr)^{-1/2},\qquad Z_0=\frac{120\pi}{\sqrt{\varepsilon_{\text{eff}}}\,\bigl[u+1.393+0.667\ln(u+1.444)\bigr]}$$
</div>

<p>The propagation constant is $\gamma=\alpha_d+j\beta$ with $\beta=2\pi f\sqrt{\varepsilon_{\text{eff}}}/c_0$ and the dielectric attenuation (conductor loss is neglected)</p>

<div class="eq">
$$\alpha_d=\frac{k_0\,\varepsilon_r\,(\varepsilon_{\text{eff}}-1)\tan\delta}{2\sqrt{\varepsilon_{\text{eff}}}\,(\varepsilon_r-1)},\qquad k_0=\frac{2\pi f}{c_0}$$
</div>

<div class="chart-card">
<h4>Microstrip geometry and impedance</h4>
<img src="assets/rf-filter-designer/figs/fig-microstrip-en.svg" alt="Left: cross-section of a microstrip with a conductor of width W on a substrate of height h and permittivity epsilon r above a ground plane, with field lines. Right: characteristic impedance against W over h for epsilon r 2.2, 4.4 and 9.8, with the 50 ohm level and the FR4 point marked.">
<p class="chart-caption">A wider strip lowers $Z_0$; a higher $\varepsilon_r$ lowers it further. FR4 ($\varepsilon_r=4.4$, $h=1.6$ mm) with $W=3$ mm gives $Z_0=50.82\ \Omega$, $\varepsilon_{\text{eff}}=3.325$; an exact 50 Ω needs $W=3.083$ mm (the “set W for Z₀” helper in the editor solves this by bisection).</p>
</div>

<p>At 2 GHz this line has $\lambda_g=c_0/(f\sqrt{\varepsilon_{\text{eff}}})=82.2$ mm and, with $\tan\delta=0.02$, $\alpha_d=0.692$ Np/m = 0.060 dB/cm.</p>

### 7.3 Stubs and the quarter-wave notch

<p>An open stub of length $\ell$ presents $Y_{\text{in}}=jY_0\tan\beta\ell$ in parallel with the line. At $\ell=\lambda_g/4$ this tends to infinity — an open stub looks like a <i>short</i> at its junction and blocks transmission. At 2 GHz on the FR4 line above, $\ell=\lambda_g/4=20.55$ mm.</p>

<div class="chart-card">
<h4>Open stub admittance and the 2 GHz notch</h4>
<img src="assets/rf-filter-designer/figs/fig-stub-en.svg" alt="Left: the tangent curve of an open stub's normalised susceptance against stub length over wavelength from 0 to 0.5, with the asymptote at one quarter wavelength. Right: S21 in dB of a microstrip line with a quarter-wave open stub: a deep notch at 2 GHz, for lossless and for FR4 loss, repeating near 6 GHz.">
<p class="chart-caption">With FR4 loss ($\tan\delta=0.02$) the notch depth is −31.2 dB; with a lossless substrate it reaches −74 dB (limited only by the 0.01 mm rounding of the stub length). The notch repeats at $3f_0=6$ GHz.</p>
</div>

### 7.4 Stepped-impedance low-pass

<p>A short line of high impedance $Z_h$ behaves approximately like a series inductor, and a short line of low impedance $Z_l$ like a shunt capacitor. Using the prototype $g_k$,</p>

<div class="eq">
$$\beta\ell_L\approx\frac{g_kZ_0}{Z_h}\quad(\text{series L}),\qquad \beta\ell_C\approx\frac{g_kZ_l}{Z_0}\quad(\text{shunt C})$$
</div>

<p>Example (after Pozar): $n=6$ Butterworth, $f_c=2.5$ GHz, $Z_h=120\ \Omega$, $Z_l=20\ \Omega$ on a substrate with $\varepsilon_r=4.2$, $h=1.58$ mm, $\tan\delta=0.02$. The editor computes the widths from the inverse Hammerstad–Jensen relation and the lengths from $\beta$ at $f_c$:</p>

<table>
<thead><tr><th>Section</th><th>Role</th><th>g<sub>k</sub></th><th>Z (Ω)</th><th>W (mm)</th><th>ℓ (mm)</th></tr></thead>
<tbody>
<tr><td>1</td><td>series L</td><td>0.5176</td><td>120</td><td>0.427</td><td>2.429</td></tr>
<tr><td>2</td><td>shunt C</td><td>1.4142</td><td>20</td><td>11.28</td><td>5.708</td></tr>
<tr><td>3</td><td>series L</td><td>1.9319</td><td>120</td><td>0.427</td><td>9.066</td></tr>
<tr><td>4</td><td>shunt C</td><td>1.9319</td><td>20</td><td>11.28</td><td>7.798</td></tr>
<tr><td>5</td><td>series L</td><td>1.4142</td><td>120</td><td>0.427</td><td>6.637</td></tr>
<tr><td>6</td><td>shunt C</td><td>0.5176</td><td>20</td><td>11.28</td><td>2.089</td></tr>
</tbody>
</table>

<div class="chart-card">
<h4>Distributed filter versus its lumped prototype</h4>
<img src="assets/rf-filter-designer/figs/fig-stepped-en.svg" alt="Left: a strip layout alternating thin high-impedance and wide low-impedance sections. Right: S21 in dB from 0 to 8 GHz; the stepped microstrip follows the lumped Butterworth prototype up to about 4 GHz, then flattens near minus 30 dB and rises again at higher frequencies.">
<p class="chart-caption">The −3 dB point lands at 2.37 GHz rather than the designed 2.5 GHz, and above ≈6 GHz a spurious passband appears: lines are only inductor- or capacitor-like while electrically short. This is exactly the kind of effect a lumped model cannot show.</p>
</div>

## 8. Validation and performance

<table>
<thead><tr><th>Check</th><th>Result</th></tr></thead>
<tbody>
<tr><td>Original Python test suite (pytest)</td><td>18 / 18 pass</td></tr>
<tr><td>JavaScript equivalents of those tests (+ extras)</td><td>20 / 20 pass</td></tr>
<tr><td>Synthesis: g-values vs published tables (4 decimals), −3.0103 dB and −0.5 dB at the edges, band-pass edges, quarter-wave transformer, stub notch, stepped filter</td><td>31 / 31 pass</td></tr>
<tr><td>400 random circuits (1–3 ports; R, L, C, TLIN, MLIN, stubs; branching; mixed port impedances) vs the original Python solver</td><td>353 solvable: max |ΔS| = 7.5×10<sup>−13</sup>. The other 47 are rejected by both; warning counts identical</td></tr>
<tr><td>dB, phase, VSWR and group delay vs scikit-rf (401-point sweep)</td><td>≤ 10<sup>−13</sup> (dB, phase, τ<sub>g</sub>); VSWR 1.4×10<sup>−7</sup> in the deep passband</td></tr>
<tr><td>Speed (author's laptop)</td><td>501 points of the default 3-node filter in ≈ 4–7 ms</td></tr>
</tbody>
</table>

<p>The first two JavaScript test files live next to the solver and run with <code>node tests/test-core.js</code> and <code>node tests/test-synth.js</code>. The random cross-check uses the original Python solver, which is not part of this site; the figures above are the numbers it produced.</p>

## 9. Limitations

- **Ideal parts.** Lumped elements have no parasitics or finite Q; microstrip uses the quasi-static Hammerstad–Jensen model (no frequency dispersion, no conductor loss, no radiation).
- **Junctions.** The width step (MSTEP) and tees are ideal connections — discontinuity capacitances are not modelled, as in the desktop version. Coupled lines and gaps are not available yet.
- **Scope.** Linear, passive, frequency-domain S-parameters only: no noise, no non-linear or time-domain analysis.
- **Interface.** One circuit at a time, single selection; the touch experience is basic.

## Reproducibility and source code

- [rf-core.js](assets/rf-filter-designer/rf-core.js): netlist, nodal solver, microstrip, post-processing
- [rf-synth.js](assets/rf-filter-designer/rf-synth.js): g-values, transformations, schematic generation, presets
- [designer.js](assets/rf-filter-designer/designer.js): editor, inspector, plots (no build step, no dependencies)
- [tests/](assets/rf-filter-designer/tests/test-core.js): the JavaScript test files
- Desktop original: [github.com/ahmetcevdetbulbul/rf-filter-designer](https://github.com/ahmetcevdetbulbul/rf-filter-designer)

## References

- Pozar, D. M. <i>Microwave Engineering</i>, 4th ed., Wiley (2011) — network analysis (ch. 4), microstrip (ch. 3), filter design (ch. 8).
- Matthaei, G. L., Young, L. & Jones, E. M. T. <i>Microwave Filters, Impedance-Matching Networks, and Coupling Structures</i>, McGraw-Hill (1964).
- Kurokawa, K. “Power waves and the scattering matrix”, IEEE Trans. Microwave Theory Tech. 13(2), 194–202 (1965).
- Ho, C.-W., Ruehli, A. E. & Brennan, P. A. “The modified nodal approach to network analysis”, IEEE Trans. Circuits Syst. 22(6), 504–509 (1975).
- Hammerstad, E. & Jensen, O. “Accurate models for microstrip computer-aided design”, IEEE MTT-S Int. Microwave Symp. Digest, 407–409 (1980).
- [scikit-rf](https://scikit-rf.org/): the Python library the desktop version uses for network objects and Touchstone export.

</div>

<div data-lang="tr">

<table>
<thead><tr><th>Öğe</th><th>Ne yapar</th></tr></thead>
<tbody>
<tr><td><strong>Örnek devre / Filtre sihirbazı</strong></td><td>Hazır bir filtre yükler ya da derece, kesim frekansı ve Z<sub>0</sub>'dan Butterworth/Chebyshev alçak-, yüksek- veya bant-geçiren merdiven filtre sentezler (oluşturmadan önce eleman değerlerini gösterir).</td></tr>
<tr><td><strong>Palet, tuval</strong></td><td>R, L, C, port, toprak, iletim hattı (TLIN), mikroşerit hat (MLIN), genişlik basamağı, açık/kısa stub, tee/cross. Sürükleyerek yerleştir; <kbd>R</kbd> döndürür, <kbd>D</kbd> çoğaltır, <kbd>Del</kbd> siler, <kbd>Ctrl+Z/Y</kbd> geri al/yinele.</td></tr>
<tr><td><strong>Özellikler</strong></td><td>Değer ve birim; mikroşerit genişlik, uzunluk, taban ε<sub>r</sub>, h, tan δ ve hesaplanan Z<sub>0</sub>, ε<sub>eff</sub>, elektriksel uzunluk; "W'yi Z<sub>0</sub> için ayarla" yardımcısı.</td></tr>
<tr><td><strong>Sonuçlar</strong></td><td>S<sub>11</sub>/S<sub>21</sub>/S<sub>12</sub>/S<sub>22</sub>; dB, faz, VSWR, grup gecikmesi ya da Smith chart; otomatik ölçümler (tepe, −3 dB noktaları, çentik, dönüş kaybı).</td></tr>
<tr><td><strong>Dosya</strong></td><td>Projeyi kaydet/aç (.json), Touchstone (.sNp) ya da şematik (.svg) dışa aktar. Devre ayrıca tarayıcında otomatik saklanır.</td></tr>
</tbody>
</table>

## 2. Arka plan: saçılma parametreleri ve Smith chart

<p>RF'de bir hat üzerindeki gerilim ve akımı ölçmek zordur; bu yüzden ağ <i>dalgalarla</i> tarif edilir. $Z_{0,k}$ referans empedanslı $k$ portunda gelen ve yansıyan güç dalgaları</p>

<div class="eq">
$$a_k=\frac{V_k+Z_{0,k}I_k}{2\sqrt{Z_{0,k}}},\qquad b_k=\frac{V_k-Z_{0,k}I_k}{2\sqrt{Z_{0,k}}},\qquad \mathbf b=\mathbf S\,\mathbf a$$
</div>

<p>şeklindedir; $|a_k|^2$ ve $|b_k|^2$ güçtür, saçılma matrisinin anlamı da $S_{ki}=b_k/a_i$'dir (diğer tüm portlar kendi $Z_{0}$'larıyla sonlandırılmış, yani $j\ne i$ için $a_j=0$). İki port arasındaki bir filtrede $S_{21}$ iletim, $S_{11}$ girişten görülen yansımadır. Araçta çizilen büyüklükler doğrudan şunlardır:</p>

<div class="eq">
$$\mathrm{IL}=-20\log_{10}|S_{21}|,\qquad \mathrm{RL}=-20\log_{10}|S_{11}|,\qquad \mathrm{VSWR}=\frac{1+|S_{11}|}{1-|S_{11}|},\qquad \tau_g=-\frac{d\varphi}{d\omega},\ \ \varphi=\arg S_{21}$$
</div>

<p>Kayıpsız iki-kapılıda enerji korunumu $|S_{11}|^2+|S_{21}|^2=1$ ister — §4'te tekrar karşılaşacağımız yararlı bir sağlama. <b>Smith chart</b>, $\Gamma=S_{11}$ yansıma katsayısının karmaşık düzlemidir ve üzerine empedans ızgarası çizilmiştir. Normalize empedans $z=Z/Z_0=r+jx$ için</p>

<div class="eq">
$$\Gamma=\frac{z-1}{z+1},\qquad z=\frac{1+\Gamma}{1-\Gamma}$$
</div>

<p>$r\ge0$ sağ yarı düzlemini birim diske eşler: merkez tam eşleşme, sol kenar kısa devre, sağ kenar açık devre, üst yarı endüktif, alt yarı kapasitiftir.</p>

<div class="chart-card">
<h4>Smith chart nasıl okunur</h4>
<img src="assets/rf-filter-designer/figs/fig-smith-tr.svg" alt="Sol kenarda kısa devre, sağ kenarda açık devre, merkezde eşleşme noktası ve z = 1 ± j1 örnek empedansları ile yansıma katsayıları işaretli bir Smith chart; sağdaki liste nasıl okunacağını anlatıyor.">
<p class="chart-caption">Sabit direnç daireleri ve sabit reaktans yayları. $z=1+j1$ noktası $\Gamma=0.2+j0.4$'e eşlenir; yani $|\Gamma|=0.447$, VSWR = 2.62, dönüş kaybı 7.0 dB.</p>
</div>

## 3. Şematikten netlist'e

<p>Bir şematik, pinli bileşenlerin ve kabloların listesidir. Elektriksel olarak yalnızca bir şey önemlidir: <i>hangi pinler aynı düğümü paylaşıyor</i>. Her pin kendi kümesinde başlar; her kablo iki pininin kümelerini birleştirir. Bu, $m$ kabloyu neredeyse doğrusal sürede işleyen klasik <b>Union-Find</b> (ayrık küme) yapısıdır. Üç ek kural tabloyu tamamlar: tüm <b>toprak</b> pinleri tek kümede birleşir ve bu küme <b>düğüm 0</b> olur; ideal bağlantı noktalarının (tee, cross, genişlik basamağı) pinleri birbiriyle birleştirilir; başka bir kablonun üzerine bırakılan kablo o kablonun uç pinine bağlanır (dallanma için ek parça gerekmez).</p>

```js
// rf-core.js — buildNetlist (alıntı)
for (const w of wires) union(key(w.item_a, w.pin_a), key(w.item_b, w.pin_b));   // kablo iki pini birleştirir
groundPins.slice(1).forEach((g) => union(groundPins[0], g));                    // tüm topraklar tek düğüm
rootToNode.set(find(groundPins[0]), 0);                                         // toprak kökü -> düğüm 0
```

<div class="chart-card">
<h4>3. derece alçak geçirende pinler → düğümler</h4>
<img src="assets/rf-filter-designer/figs/fig-netlist-tr.svg" alt="İki port, iki bobin ve toprağa şönt bir kondansatörden oluşan merdiven şematik. Kablolar elektriksel düğümlere göre renklendirilmiş; bir tablo hangi pinlerin 0'dan 3'e düğümlere ait olduğunu listeliyor.">
<p class="chart-caption">Altı bileşen, üç toprak-dışı düğüm ve toprak düğümünü verir. Netlist adımı, simülasyondan önce sorunları da bildirir: asılı pin (tek pinli düğüm), aynı düğümde birden çok port, toprağa kısa devre port.</p>
</div>

## 4. Nodal admitans analizi

<p>$n$ toprak-dışı düğümle, her düğümde Kirchhoff akım yasası düğüm gerilimleri için doğrusal bir sistem verir; her $\omega$ frekansı için</p>

<div class="eq">
$$\mathbf Y(\omega)\,\mathbf V=\mathbf I$$
</div>

<p>Anahtar fikir (SPICE tarzı "modifiye nodal analiz"in kullandığı fikir) şudur: <i>her eleman kendi admitansını matrisin birkaç hücresine ekler</i>. $a$ ve $b$ düğümleri arasındaki $y$ admitanslı iki uçlu bir eleman şunu ekler:</p>

<div class="eq">
$$Y_{aa}\mathrel{+}=y,\qquad Y_{bb}\mathrel{+}=y,\qquad Y_{ab}\mathrel{-}=y,\qquad Y_{ba}\mathrel{-}=y$$
</div>

<table>
<thead><tr><th>Eleman</th><th>Admitans y(ω)</th></tr></thead>
<tbody>
<tr><td>Direnç R</td><td>$1/R$</td></tr>
<tr><td>Bobin L</td><td>$\dfrac{1}{j\omega L}$</td></tr>
<tr><td>Kondansatör C</td><td>$j\omega C$</td></tr>
</tbody>
</table>

<div class="chart-card">
<h4>İki uçlu bir elemanın damgalanması</h4>
<img src="assets/rf-filter-designer/figs/fig-stamp-tr.svg" alt="a ve b düğümleri arasında iki uçlu bir eleman; yanında (a,a), (a,b), (b,a), (b,b) hücreleri +y, −y, −y, +y ile vurgulanmış 5×5 bir matris.">
<p class="chart-caption">Damgalar basitçe toplandığı için seri zincirler, paralel kollar ve köprülü ağlar aynı kodu kullanır — ABCD matris çarpım sırası diye bir dert yok. Toprağa bağlı pin, satırını ve sütununu düşürür.</p>
</div>

<p><b>Dağıtık elemanlar.</b> $\ell$ uzunluklu, $Z_0$ karakteristik empedanslı ve $\gamma=\alpha+j\beta$ yayılma sabitli bir iletim hattı, ABCD matrisiyle tanımlanan bir iki-kapılıdır; admitans parametrelerine çevrilir ve diğer iki-kapılılar gibi damgalanır:</p>

<div class="eq">
$$\begin{bmatrix}A&B\\C&D\end{bmatrix}=\begin{bmatrix}\cosh\gamma\ell & Z_0\sinh\gamma\ell\\ \sinh(\gamma\ell)/Z_0 & \cosh\gamma\ell\end{bmatrix},\qquad Y_{11}=\frac{D}{B},\quad Y_{12}=\frac{BC-AD}{B},\quad Y_{21}=-\frac1B,\quad Y_{22}=\frac{A}{B}$$
</div>

<p>Tek-kapılı bir <b>stub</b>, düğümüne bağlı bir şönt admitanstır: açık devre için $Y_{\text{in}}=\tanh(\gamma\ell)/Z_0$, kısa devre için $Y_{\text{in}}=1/\bigl(Z_0\tanh\gamma\ell\bigr)$ (§7).</p>

<h3>Çözülmüş örnek: f<sub>c</sub>'de 3. derece Butterworth alçak geçiren</h3>

<p>Varsayılan devre, iki 50 Ω port arasında seri-L, şönt-C, seri-L merdivenidir: $L_1=L_2=7.9577$ nH ve $C_1=6.3662$ pF (§6'da türetilir). Üç toprak-dışı düğümü var: iki port düğümü ve orta düğüm. $f_c=1$ GHz'de eleman admitansları $y_L=1/(j\omega_cL)=-j0.02$ S, $y_C=j\omega_cC=+j0.04$ S ve her port sonlandırması $1/Z_0=0.02$ S olduğundan</p>

<div class="eq">
$$\mathbf Y(\omega_c)=\begin{bmatrix}\tfrac1{Z_0}+y_L & -y_L & 0\\ -y_L & 2y_L+y_C & -y_L\\ 0 & -y_L & y_L+\tfrac1{Z_0}\end{bmatrix}=\begin{bmatrix}0.02-j0.02 & +j0.02 & 0\\ +j0.02 & 0 & +j0.02\\ 0 & +j0.02 & 0.02-j0.02\end{bmatrix}\ \mathrm{S}$$
</div>

<p>(orta köşegen elemanı sıfırdır, çünkü iki bobin ve kondansatör tam kesim frekansında rezonansa girer). Port 1 $\mathbf I=(2/\sqrt{50},0,0)^{T}$ ile uyarıldığında (§5), ikinci satır $V_3=-V_1$, üçüncü satır $V_2=-(1+j)V_1$, birinci satır $V_1=\dfrac{2/\sqrt{50}}{0.04\,(1-j)}$ verir. Dolayısıyla</p>

<div class="eq">
$$S_{21}=\frac{V_3}{\sqrt{50}}=-\frac{1}{1-j}=-0.5-j0.5,\qquad S_{11}=\frac{V_1}{\sqrt{50}}-1=\frac{1}{1-j}-1=-0.5+j0.5$$
</div>

<p>yani $|S_{21}|=1/\sqrt2$, yani <b>−3.0103 dB</b> — tam olarak kesim tanımı — ve enerji korunumunun istediği gibi $|S_{11}|^2+|S_{21}|^2=0.5+0.5=1$. Çözücünün bu devre için yazdığı sayılar bunlardır.</p>

## 5. S-parametrelerini çıkarmak: dalga-kaynağı yöntemi

<p>$k$ portu, $Z_{0,k}$ ile seri bir Thévenin kaynağı $V_{s,k}$ olarak modellenir. $V=\sqrt{Z_0}\,(a+b)$ ve $I=(a-b)/\sqrt{Z_0}$ ilişkilerinden, $V_s=2\sqrt{Z_{0}}\,a$ kaynağı $a$ gelen dalgasını başlatır. Norton eşdeğeri, port düğümüne $V_s/Z_{0}=2a/\sqrt{Z_{0}}$ akımı ve ona paralel $1/Z_{0}$ iletkenliğidir. Dolayısıyla $i$ portunda birim dalga $a_i=1$, diğerlerinde sıfır için</p>

<div class="eq">
$$\Bigl[\mathbf Y+\operatorname{diag}\bigl(1/Z_{0,k}\bigr)\Bigr]\mathbf V^{(i)}=\frac{2}{\sqrt{Z_{0,i}}}\,\mathbf e_i,\qquad S_{ki}=\frac{V^{(i)}_k}{\sqrt{Z_{0,k}}}-\delta_{ki}$$
</div>

<div class="chart-card">
<h4>Bir uyarım, S'nin bir sütununu verir</h4>
<img src="assets/rf-filter-designer/figs/fig-wave-tr.svg" alt="Yan yana üç kutu: Thevenin kaynağı olarak port 1, devre ve sonlandırma olarak port 2; gelen dalga a1 = 1, yansıyan dalga b1 = S11 ve iletilen dalga b2 = S21 okları. Altta üç adım: enjekte et, çöz, oku.">
<p class="chart-caption">$\mathbf Y+\operatorname{diag}(1/Z_0)$ matrisi her frekans için bir kez ayrıştırılır (kısmi pivotlamalı LU); sonra her port yalnızca bir ileri/geri yerine koymaya mal olur. Tüm portlar ve frekanslar üzerinde tekrarlamak tam $\mathbf S(\omega)$'yı verir.</p>
</div>

```js
// rf-core.js — solveS (alıntı): frekans başına bir LU, port başına bir uyarım
const piv = luFactor(Yre, Yim, n);
for (let i = 0; i < nPorts; i++) {
  bre[nodeIndex.get(portNode[i])] = 2 / Math.sqrt(portZ0[i]);          // I_i = 2/√Z0
  luSolve(Yre, Yim, n, piv, bre, bim);                                 // V = Y⁻¹ I
  for (let k = 0; k < nPorts; k++)                                     // b_k = V_k/√Z0k − a_k
    S[k][i] = [vr(k) / Math.sqrt(portZ0[k]) - (k === i ? 1 : 0), vi(k) / Math.sqrt(portZ0[k])];
}
```

<p>Yapı gereği sağlanan sağlamalar: $Z_0$'ı port empedansına eşit bir iletim hattı her uzunlukta $S_{11}=0$ ve $|S_{21}|=1$ verir; her resiprok ağ $S_{21}=S_{12}$'dir; kayıpsız ağ $|S_{11}|^2+|S_{21}|^2=1$'e uyar (üçü de test paketinde, §8).</p>

## 6. Prototiplerden filtre sentezi

### 6.1 Alçak geçiren prototip

<p>Klasik filtre tasarımı, normalize bir alçak geçiren merdivenle başlar — kaynak direnci 1 Ω, kesim $\omega=1$ rad/s, dönüşümlü seri bobin ve şönt kondansatörler $g_1,g_2,\dots,g_n$, yük $g_{n+1}$. $g_k$ değerleri yanıtın şeklini belirler. <b>Butterworth</b> (maksimum düz) yanıt için</p>

<div class="eq">
$$|S_{21}|^2=\frac{1}{1+(\omega/\omega_c)^{2n}},\qquad g_k=2\sin\frac{(2k-1)\pi}{2n},\quad g_{n+1}=1$$
</div>

<p>ve $L_{Ar}$ dB geçirme bandı dalgalanmalı <b>Chebyshev</b> (eşit dalgalı) yanıt için, $T_n$ Chebyshev polinomu ve $\varepsilon=\sqrt{10^{L_{Ar}/10}-1}$ olmak üzere,</p>

<div class="eq">
$$|S_{21}|^2=\frac{1}{1+\varepsilon^2T_n^2(\omega/\omega_c)},\qquad \beta=\ln\coth\frac{L_{Ar}}{17.3718},\quad \gamma=\sinh\frac{\beta}{2n},\quad a_k=\sin\frac{(2k-1)\pi}{2n},\quad b_k=\gamma^2+\sin^2\frac{k\pi}{n}$$
$$g_1=\frac{2a_1}{\gamma},\qquad g_k=\frac{4a_{k-1}a_k}{b_{k-1}g_{k-1}}\ \ (k=2,\dots,n),\qquad g_{n+1}=\begin{cases}1 & n\ \text{tek}\\ \coth^2(\beta/4) & n\ \text{çift}\end{cases}$$
</div>

<p>(kod bunları yayımlanmış tablolarla dört ondalığa kadar karşılaştırır: örn. 0.5 dB, $n=3$ için 1.5963, 1.0967, 1.5963, 1). <b>Çift</b> dereceli Chebyshev'de $g_{n+1}\ne1$ olduğundan yük $R_L=g_{n+1}Z_0$ olmalıdır — sihirbaz Port 2'yi buna göre ayarlar ($n=4$, 0.5 dB için 99.2 Ω).</p>

### 6.2 Ölçekleme ve frekans dönüşümleri

<p>Bir prototip iki yer değiştirmeyle gerçek filtreye dönüşür: $Z_0$ ile empedans ölçekleme ve $\omega_c$ ile frekans ölçekleme. Aynı merdivenden <b>yüksek geçiren</b> ($\omega\to\omega_c/\omega$; bobinleri kondansatörle değiştirir) ve <b>bant geçiren</b> ($\omega\to\frac{1}{\Delta}\bigl(\frac{\omega}{\omega_0}-\frac{\omega_0}{\omega}\bigr)$; her elemanı bir rezonatöre çevirir) de elde edilir.</p>

<div class="chart-card">
<h4>Üç yanıt için eleman değerleri</h4>
<img src="assets/rf-filter-designer/figs/fig-transform-tr.svg" alt="Devre kollarının tablosu: alçak geçirende seri bobin ve şönt kondansatör; yüksek geçirende seri kondansatör ve şönt bobin; bant geçirende seri kolda seri L-C çifti, şönt kolda paralel L-C çifti; her biri eleman formülüyle.">
<p class="chart-caption">Alçak/yüksek geçirende $\omega_c=2\pi f_c$; bant geçirende $\omega_0=2\pi\sqrt{f_1f_2}$ ve oransal bant genişliği $\Delta=(f_2-f_1)/f_0$. Bant geçiren rezonatör yapısı gereği $f_0$'a ayarlıdır.</p>
</div>

### 6.3 Çözülmüş örnek

<p>3. derece Butterworth, $f_c=1$ GHz, $Z_0=50\ \Omega$: $g=(1,\,2,\,1)$, dolayısıyla</p>

<div class="eq">
$$L_1=L_3=\frac{g_1Z_0}{2\pi f_c}=\frac{50}{2\pi\cdot10^{9}}=7.9577\ \text{nH},\qquad C_2=\frac{g_2}{2\pi f_cZ_0}=\frac{2}{2\pi\cdot10^{9}\cdot50}=6.3662\ \text{pF}$$
</div>

<p>Bunlar varsayılan devredeki değerlerdir. Yanıtı — ve Smith chart üzerinde S<sub>11</sub>'i; düşük frekansta merkezden (eşleşme) başlayıp durdurma bandında kenara (tam yansıma) spiral çizer — aşağıda. $2f_c$'de zayıflama zaten 18.1 dB'dir ve asimptotik eğim $20n=60$ dB/dekad'dır.</p>

<div class="chart-card">
<h4>3. derece Butterworth alçak geçiren, çözücünün hesapladığı şekliyle</h4>
<img src="assets/rf-filter-designer/figs/fig-example-tr.svg" alt="Solda: 0–5 GHz arasında 3. derece Butterworth alçak geçiren filtre için dB cinsinden |S21| ve |S11|, −3 dB noktası 1 GHz'de. Sağda: Smith chart üzerinde S11 izi; 10 MHz'de merkeze yakın başlayıp 5 GHz'de kenara spiral çiziyor.">
<p class="chart-caption">$|S_{21}|$ tam 1 GHz'de −3.01 dB'yi keser; $|S_{11}|$ geçirme bandının derinlerinde −60 dB'nin altındadır ve durdurma bandında 0 dB'ye yaklaşır (eksenin altında kırpılmıştır).</p>
</div>

### 6.4 Butterworth ve Chebyshev: derece seçimi

<p>$\omega_s$ frekansında gereken $L_{As}$ zayıflaması verildiğinde en küçük dereceler</p>

<div class="eq">
$$n_{\text{Butt}}\ \ge\ \frac{\log\bigl(10^{L_{As}/10}-1\bigr)}{2\log(\omega_s/\omega_c)},\qquad n_{\text{Cheb}}\ \ge\ \frac{\cosh^{-1}\sqrt{\dfrac{10^{L_{As}/10}-1}{10^{L_{Ar}/10}-1}}}{\cosh^{-1}(\omega_s/\omega_c)}$$
</div>

<p>$2f_c$'de 40 dB için: Butterworth $n\ge6.64\to7$ ister; 0.5 dB'lik Chebyshev yalnızca $n\ge4.82\to5$. Çözücüyle kontrol: Butterworth $n=6$ −36.1 dB verir (yetmez), $n=7$ −42.1 dB; Chebyshev $n=4$ −30.6 dB verir (yetmez), $n=5$ −42.0 dB. Daha dik etek, geçirme bandı dalgalanması ve daha az doğrusal faz (daha çok grup gecikmesi değişimi) pahasınadır; yani seçim bir takastır.</p>

<div class="chart-card">
<h4>Eğim – derece ilişkisi</h4>
<img src="assets/rf-filter-designer/figs/fig-responses-tr.svg" alt="f/fc'ye göre 0–3 arasında dB cinsinden |S21|'in iki paneli. Solda 2., 3., 5. ve 7. derece Butterworth yanıtları düzgünce düşüyor. Sağda 3., 5. ve 7. derece Chebyshev 0.5 dB yanıtları daha hızlı düşüyor ve küçük bir geçirme bandı dalgalanması var.">
<p class="chart-caption">Chebyshev'de $f_c$, dalgalanma bandının kenarıdır (−0.5 dB), −3 dB noktası değil. Aynı dereceleri Filtre sihirbazında dene.</p>
</div>

<p>Aynı prototipten bir <b>bant geçiren</b>: $f_1=0.9$ GHz, $f_2=1.1$ GHz, $n=3$ için merkez $f_0=0.99499$ GHz ve $\Delta=0.20101$'dir. Seri kollar $L=39.789$ nH ile seri $C=0.6431$ pF; şönt kol $C=31.831$ pF ile paralel $L=0.8038$ nH olur. Çözücü, tam 0.9 ve 1.1 GHz'de −3.01 dB'yi doğrular.</p>

## 7. Dağıtık elemanlar ve mikroşerit

### 7.1 Çeyrek dalga eşleştirici

<p>$\ell=\lambda/4$ uzunluklu bir hat empedansı ters çevirir, $Z_{\text{in}}=Z_T^2/Z_L$; dolayısıyla $Z_T=\sqrt{Z_0Z_L}$ olan bir kesit, tek bir frekansta $Z_0$'ı $Z_L$'ye eşler. 50 Ω → 100 Ω için: 2 GHz'de $Z_T=70.711\ \Omega$ ve $\ell=37.474$ mm (ε<sub>eff</sub> = 1). Çözücü 2 GHz'de $S_{11}=-106.7$ dB (sayısal sıfır), hattın $\lambda/8$ ve $3\lambda/8$ olduğu 1 GHz ve 3 GHz'de −12.3 dB verir — tek kesitin bant genişliği sınırı. Örnek listesinin son maddesidir.</p>

### 7.2 Mikroşerit: Hammerstad–Jensen

<p>$h$ yüksekliğinde, $\varepsilon_r$ bağıl dielektrik sabitli bir tabanda $W$ genişlikli bir şerit için $u=W/h$ olsun. Kapalı-form model <b>efektif dielektrik sabitini</b> ve karakteristik empedansı verir:</p>

<div class="eq">
$$u\le1:\quad \varepsilon_{\text{eff}}=\frac{\varepsilon_r+1}{2}+\frac{\varepsilon_r-1}{2}\Bigl[\bigl(1+\tfrac{12}{u}\bigr)^{-1/2}+0.04(1-u)^2\Bigr],\qquad Z_0=\frac{60}{\sqrt{\varepsilon_{\text{eff}}}}\ln\Bigl(\frac{8}{u}+\frac{u}{4}\Bigr)$$
$$u>1:\quad \varepsilon_{\text{eff}}=\frac{\varepsilon_r+1}{2}+\frac{\varepsilon_r-1}{2}\bigl(1+\tfrac{12}{u}\bigr)^{-1/2},\qquad Z_0=\frac{120\pi}{\sqrt{\varepsilon_{\text{eff}}}\,\bigl[u+1.393+0.667\ln(u+1.444)\bigr]}$$
</div>

<p>Yayılma sabiti $\gamma=\alpha_d+j\beta$'dır; $\beta=2\pi f\sqrt{\varepsilon_{\text{eff}}}/c_0$ ve dielektrik zayıflaması (iletken kaybı ihmal edilir)</p>

<div class="eq">
$$\alpha_d=\frac{k_0\,\varepsilon_r\,(\varepsilon_{\text{eff}}-1)\tan\delta}{2\sqrt{\varepsilon_{\text{eff}}}\,(\varepsilon_r-1)},\qquad k_0=\frac{2\pi f}{c_0}$$
</div>

<div class="chart-card">
<h4>Mikroşerit geometrisi ve empedansı</h4>
<img src="assets/rf-filter-designer/figs/fig-microstrip-tr.svg" alt="Solda: toprak düzlemi üzerinde h yüksekliğinde ve epsilon r dielektrik sabitli tabanın üstünde W genişlikli iletkenin kesiti ve alan çizgileri. Sağda: epsilon r 2.2, 4.4 ve 9.8 için W/h'ye göre karakteristik empedans; 50 ohm seviyesi ve FR4 noktası işaretli.">
<p class="chart-caption">Daha geniş şerit $Z_0$'ı düşürür; daha yüksek $\varepsilon_r$ daha da düşürür. $W=3$ mm FR4 ($\varepsilon_r=4.4$, $h=1.6$ mm) $Z_0=50.82\ \Omega$, $\varepsilon_{\text{eff}}=3.325$ verir; tam 50 Ω için $W=3.083$ mm gerekir (editördeki "W'yi Z₀ için ayarla" yardımcısı bunu ikili aramayla çözer).</p>
</div>

<p>2 GHz'de bu hat için $\lambda_g=c_0/(f\sqrt{\varepsilon_{\text{eff}}})=82.2$ mm ve $\tan\delta=0.02$ ile $\alpha_d=0.692$ Np/m = 0.060 dB/cm'dir.</p>

### 7.3 Stub'lar ve çeyrek dalga çentiği

<p>$\ell$ uzunluklu açık bir stub, hatta paralel $Y_{\text{in}}=jY_0\tan\beta\ell$ sunar. $\ell=\lambda_g/4$'te bu sonsuza gider — açık stub bağlantı noktasında <i>kısa devre</i> gibi görünür ve iletimi keser. Yukarıdaki FR4 hatta 2 GHz'de $\ell=\lambda_g/4=20.55$ mm'dir.</p>

<div class="chart-card">
<h4>Açık stub admitansı ve 2 GHz çentiği</h4>
<img src="assets/rf-filter-designer/figs/fig-stub-tr.svg" alt="Solda: stub uzunluğu/dalga boyu 0–0.5 aralığında açık stub'ın normalize süseptansının tanjant eğrisi, çeyrek dalga boyunda asimptot. Sağda: çeyrek dalga açık stub'lı mikroşerit hattın dB cinsinden S21'i: 2 GHz'de derin bir çentik; kayıpsız ve FR4 kayıplı, 6 GHz civarında tekrarlanıyor.">
<p class="chart-caption">FR4 kaybıyla ($\tan\delta=0.02$) çentik derinliği −31.2 dB'dir; kayıpsız tabanda −74 dB'ye iner (yalnızca stub uzunluğunun 0.01 mm yuvarlamasıyla sınırlı). Çentik $3f_0=6$ GHz'de tekrarlanır.</p>
</div>

### 7.4 Kademeli empedanslı alçak geçiren

<p>Yüksek empedanslı $Z_h$ kısa bir hat yaklaşık seri bobin gibi, düşük empedanslı $Z_l$ kısa bir hat şönt kondansatör gibi davranır. Prototip $g_k$ ile,</p>

<div class="eq">
$$\beta\ell_L\approx\frac{g_kZ_0}{Z_h}\quad(\text{seri L}),\qquad \beta\ell_C\approx\frac{g_kZ_l}{Z_0}\quad(\text{şönt C})$$
</div>

<p>Örnek (Pozar'dan uyarlama): $n=6$ Butterworth, $f_c=2.5$ GHz, $Z_h=120\ \Omega$, $Z_l=20\ \Omega$; taban $\varepsilon_r=4.2$, $h=1.58$ mm, $\tan\delta=0.02$. Editör genişlikleri ters Hammerstad–Jensen bağıntısından, uzunlukları $f_c$'deki $\beta$'dan hesaplar:</p>

<table>
<thead><tr><th>Kesit</th><th>Görev</th><th>g<sub>k</sub></th><th>Z (Ω)</th><th>W (mm)</th><th>ℓ (mm)</th></tr></thead>
<tbody>
<tr><td>1</td><td>seri L</td><td>0.5176</td><td>120</td><td>0.427</td><td>2.429</td></tr>
<tr><td>2</td><td>şönt C</td><td>1.4142</td><td>20</td><td>11.28</td><td>5.708</td></tr>
<tr><td>3</td><td>seri L</td><td>1.9319</td><td>120</td><td>0.427</td><td>9.066</td></tr>
<tr><td>4</td><td>şönt C</td><td>1.9319</td><td>20</td><td>11.28</td><td>7.798</td></tr>
<tr><td>5</td><td>seri L</td><td>1.4142</td><td>120</td><td>0.427</td><td>6.637</td></tr>
<tr><td>6</td><td>şönt C</td><td>0.5176</td><td>20</td><td>11.28</td><td>2.089</td></tr>
</tbody>
</table>

<div class="chart-card">
<h4>Dağıtık filtre ve toplu prototipi</h4>
<img src="assets/rf-filter-designer/figs/fig-stepped-tr.svg" alt="Solda: dönüşümlü ince yüksek empedanslı ve geniş düşük empedanslı kesitlerden oluşan şerit yerleşimi. Sağda: 0–8 GHz arasında dB cinsinden S21; kademeli mikroşerit yaklaşık 4 GHz'e kadar toplu Butterworth prototipini izliyor, sonra −30 dB civarında düzleşiyor ve yüksek frekanslarda yeniden yükseliyor.">
<p class="chart-caption">−3 dB noktası tasarlanan 2.5 GHz yerine 2.37 GHz'e düşer ve ≈6 GHz üzerinde sahte bir geçirme bandı belirir: hatlar yalnızca elektriksel olarak kısayken bobin ya da kondansatör gibidir. Toplu bir modelin gösteremeyeceği türden bir etki tam olarak budur.</p>
</div>

## 8. Doğrulama ve başarım

<table>
<thead><tr><th>Kontrol</th><th>Sonuç</th></tr></thead>
<tbody>
<tr><td>Orijinal Python test paketi (pytest)</td><td>18 / 18 geçti</td></tr>
<tr><td>Bu testlerin JavaScript karşılıkları (+ ekler)</td><td>20 / 20 geçti</td></tr>
<tr><td>Sentez: g-değerleri yayımlanmış tablolarla (4 ondalık), kenarlarda −3.0103 dB ve −0.5 dB, bant geçiren kenarları, çeyrek dalga eşleştirici, stub çentiği, kademeli filtre</td><td>31 / 31 geçti</td></tr>
<tr><td>400 rastgele devre (1–3 port; R, L, C, TLIN, MLIN, stub; dallanma; karışık port empedansları) – orijinal Python çözücüyle</td><td>353 çözülebilir: maks |ΔS| = 7.5×10<sup>−13</sup>. Kalan 47'si ikisi tarafından da reddedilir; uyarı sayıları aynı</td></tr>
<tr><td>dB, faz, VSWR ve grup gecikmesi – scikit-rf ile (401 noktalık tarama)</td><td>≤ 10<sup>−13</sup> (dB, faz, τ<sub>g</sub>); derin geçirme bandında VSWR 1.4×10<sup>−7</sup></td></tr>
<tr><td>Hız (yazarın dizüstü bilgisayarı)</td><td>Varsayılan 3 düğümlü filtrenin 501 noktası ≈ 4–7 ms</td></tr>
</tbody>
</table>

<p>İlk iki JavaScript test dosyası çözücünün yanında durur ve <code>node tests/test-core.js</code> ile <code>node tests/test-synth.js</code> ile çalışır. Rastgele çapraz kontrol, bu sitenin parçası olmayan orijinal Python çözücüyü kullanır; yukarıdaki sayılar onun ürettiği değerlerdir.</p>

## 9. Sınırlamalar

- **İdeal parçalar.** Toplu elemanların parazitiği ya da sonlu Q'su yoktur; mikroşerit yarı-statik Hammerstad–Jensen modelini kullanır (frekans dispersiyonu, iletken kaybı ve ışıma yok).
- **Bağlantı noktaları.** Genişlik basamağı (MSTEP) ve tee'ler ideal bağlantılardır — süreksizlik kapasitansları modellenmez (masaüstü sürümdeki gibi). Çiftlenmiş hatlar ve boşluklar henüz yok.
- **Kapsam.** Yalnızca doğrusal, pasif, frekans-bölgesi S-parametreleri: gürültü, doğrusal olmayan ya da zaman-bölgesi analizi yok.
- **Arayüz.** Her seferinde tek devre, tek seçim; dokunmatik deneyim temel düzeyde.

## Tekrarlanabilirlik ve kaynak kod

- [rf-core.js](assets/rf-filter-designer/rf-core.js): netlist, nodal çözücü, mikroşerit, sonuç işlemleri
- [rf-synth.js](assets/rf-filter-designer/rf-synth.js): g-değerleri, dönüşümler, şematik üretimi, hazır devreler
- [designer.js](assets/rf-filter-designer/designer.js): editör, özellik paneli, grafikler (derleme adımı yok, bağımlılık yok)
- [tests/](assets/rf-filter-designer/tests/test-core.js): JavaScript test dosyaları
- Masaüstü orijinali: [github.com/ahmetcevdetbulbul/rf-filter-designer](https://github.com/ahmetcevdetbulbul/rf-filter-designer)

## Kaynakça

- Pozar, D. M. <i>Microwave Engineering</i>, 4. bas., Wiley (2011) — ağ analizi (böl. 4), mikroşerit (böl. 3), filtre tasarımı (böl. 8).
- Matthaei, G. L., Young, L. & Jones, E. M. T. <i>Microwave Filters, Impedance-Matching Networks, and Coupling Structures</i>, McGraw-Hill (1964).
- Kurokawa, K. “Power waves and the scattering matrix”, IEEE Trans. Microwave Theory Tech. 13(2), 194–202 (1965).
- Ho, C.-W., Ruehli, A. E. & Brennan, P. A. “The modified nodal approach to network analysis”, IEEE Trans. Circuits Syst. 22(6), 504–509 (1975).
- Hammerstad, E. & Jensen, O. “Accurate models for microstrip computer-aided design”, IEEE MTT-S Int. Microwave Symp. Digest, 407–409 (1980).
- [scikit-rf](https://scikit-rf.org/): masaüstü sürümün ağ nesneleri ve Touchstone dışa aktarımı için kullandığı Python kütüphanesi.

</div>
