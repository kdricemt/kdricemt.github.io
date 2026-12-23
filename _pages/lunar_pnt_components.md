---
layout: single
title: "Lunar PNT Components"
description: "The building blocks of a Lunar GPS: reference frames, time, orbits, transfers, constellations, orbit determination, navigation messages, and integrity."
permalink: /lunar-pnt-primer/components/
header:
  og_image: social/lunar_pnt_primer.jpg
author_profile: true
toc: true
toc_label: "On this page"
toc_icon: "cog"
toc_sticky: true
---

{% include primer-nav.html %}

A lunar navigation system is built from several pieces that depend on each other. This part introduces them in the same order as my [dissertation](https://purl.stanford.edu/wx922dp2089): how positions and time are defined, where the satellites go, how they know their own orbits and clocks, what they broadcast, and how users can trust it.

## 2.1 Reference Frames and Time {#reference-frames-and-time}
Before anything can be located, "where" and "when" need a definition. Every other part of the system builds on these two.

### 2.1.1 Reference Frames: Where Is "Here" on the Moon? {#reference-frames-where-is-here-on-the-moon}
Coordinates only mean something within a reference frame. Lunar navigation uses two kinds.

**Inertial frames** do not rotate with respect to distant stars. They are used to compute orbits. There is one centered on the solar system's center of mass (BCRS), one on the Earth (GCRS), and one on the Moon (LCRS). The International Astronomical Union adopted the lunar one in 2024.

**Moon-fixed frames** rotate with the Moon. They are used for maps and surface positions. There are two:

| | Principal Axis (PA) | Mean Earth (ME) |
|---|---|---|
| Axes follow | The Moon's moments of inertia | The mean Earth direction and mean rotation axis |
| Used for | Gravity fields and orbit computation | Maps, terrain models, and landing sites |
{: style="display: table; width: 100%; white-space: normal;"}

The animation below shows how the PA frame moves relative to the inertial frame:

<div class="pnt-demo" data-demo="frames" data-src="/assets/data/reference_frames.json" role="group" aria-label="Animation of the Moon-fixed principal axis frame moving relative to the inertial frame">Loading the interactive figure. It needs JavaScript.</div>

*Moon orientation from the JPL DE440 ephemeris, computed with [LuPNT](/research/lupnt/). Both frames are centered on the Moon. The inertial axes are aligned with the Earth's equator, so the Moon appears tilted.*

- **Over a month**, the PA frame turns once every 27.3 days, the same time the Moon takes to orbit the Earth. This is why we always see the same side. The match is not perfect: the orbit is elliptical and tilted, so the Earth swings by about 7° around the PA X axis. This apparent wobble is called **libration**.
- **Over 18.6 years**, the pole itself slowly traces a circle, tilted by about 1.5° from the ecliptic pole.

A receiver on the surface has to apply this rotation to combine satellite orbits (inertial) with map positions (Moon-fixed).

The ME frame turns together with the PA frame, but the two differ by a small fixed rotation, which moves a point on the surface by about 860 m. Mixing them up is an easy way to miss a landing site. Which one should become the international standard is still being debated.

### 2.1.2 Time: Clocks Tick Faster on the Moon {#time-clocks-tick-faster-on-the-moon}
According to general relativity, clocks tick faster in weaker gravity. Lunar time gains about **56 microseconds per day** on Earth time. At the speed of light, that corresponds to about 17 km, so a lunar navigation system needs its own time scale and an accurate link to time on Earth.

<div style="text-align: center;">
<img src = "/images/lunar_time/header.svg" alt="Satellites broadcast a navigation signal to clocks on the lunar surface, with time transfer links to Earth" style="width:100%; max-width:640px;">
</div>
<br>

### 2.1.3 How UTC Is Realized on Earth {#how-utc-is-realized-on-earth}
**Coordinated Universal Time (UTC)** is not the reading of one master clock. It is computed as follows:

1. **Many clocks run in parallel.** About 80 laboratories around the world operate roughly 450 atomic clocks.
2. **The laboratories compare their clocks**, mostly through GNSS and communication satellites, and send the data to the International Bureau of Weights and Measures (BIPM).
3. **The BIPM computes a weighted average.** It corrects the rate using the best frequency standards, which realize the SI second. This gives International Atomic Time (TAI). Adding leap seconds gives UTC.

This takes time, so UTC is only known afterwards. For real-time use, each laboratory *k* keeps its own physical version, called **UTC(k)**, such as UTC(USNO) in the United States or UTC(NICT) in Japan. Every month, the BIPM publishes how far each one was from UTC in its [Circular T](https://www.bipm.org/en/time-ftp/circular-t), and the laboratories use this to steer their clocks.

GPS connects to this system through UTC(USNO). The satellites broadcast the offset between GPS Time and UTC(USNO), so any receiver can obtain UTC.

### 2.1.4 Why the Moon Needs a Different Strategy {#why-the-moon-needs-a-different-strategy}
We cannot simply add a "UTC(Moon)" to this list:

| | Earth | Moon |
|---|---|---|
| Clocks | Hundreds, in controlled laboratories | A few at first, on satellites and landers with limited mass and power |
| Clock rate relative to UTC | Nearly the same everywhere, after a small correction for height | About 56 microseconds per day faster, with small periodic variations |
| Comparing clocks | Continuous links between laboratories | Links over 380,000 km, between moving clocks, with limited antenna time |
{: style="display: table; width: 100%; white-space: normal;"}

The clock rate deserves a closer look. The SI second is defined by a clock's own **proper time**, so an ideal clock realizes the same SI second on the Earth and on the Moon. UTC is different: it is a **coordinate time scale**, and its rate is tied to the geoid, the Earth's sea-level surface. Clocks elsewhere tick at a different rate relative to UTC, and need a relativistic correction.

For a laboratory on Earth, this correction is only about one part in $$10^{13}$$ per kilometer of height, and is nearly constant. For a clock on the lunar surface, it is about 6.5 parts in $$10^{10}$$, thousands of times larger, and it varies as the Moon moves around the Earth and the Sun.

Steering lunar clocks to UTC would be possible in principle, but precise measurements between lunar clocks would then need this large and varying correction. It is more practical to define a time scale within the Moon's own reference system, and to relate it to UTC through a known transformation. With so few clocks, realizing it may also have to rely on the navigation satellites themselves, and on regular comparisons with clocks on Earth.

### 2.1.5 Open Question: Tracing Lunar Time to UTC {#open-question-tracing-lunar-time-to-utc}
A time scale is **traceable** to UTC if its offset from UTC is known through an unbroken chain of comparisons, each with a stated uncertainty. For the Moon, the chain could look like this:

**Lunar clock → link to Earth → ground station clock → UTC(k) → UTC**

How to do this in practice is still an open question:

- **Which lunar time scale?** The International Astronomical Union defined Lunar Coordinate Time (TCL) in 2024. Agencies are still discussing whether to use it directly, or a scaled version whose average rate matches clocks on the surface, often called Lunar Time (TL).
- **Who realizes it, and where?** Clocks could be on the surface or in orbit. Each provider could keep its own version, as laboratories do with UTC(k), but someone then has to compare them.
- **How large is the uncertainty?** The comparison needs a relativistic model, which depends on the positions of the Earth and the Moon. Errors in the model and in the link add to those of the clocks.

In October 2026, an [international resolution](https://www.bipm.org/en/cgpm-2026/resolution-6) asked the BIPM, national laboratories, and space agencies to work on this together. It did not choose a final time scale.

Read more: [Lunar Time Scales](/research/lunar_time/)

## 2.2 Orbit and Constellation Design {#orbit-and-constellation-design}
The next question is where to put the satellites. This includes the shape of each orbit, the way to get there, and the arrangement of all satellites together.

### 2.2.1 Orbits: Staying Above the Moon {#orbits-staying-above-the-moon}
Low lunar orbits are disturbed by the Moon's lumpy gravity field. Above roughly 2,000 km altitude, Earth's gravity becomes the main disturbance. It slowly stretches many orbits until they hit the surface.

**Elliptical Lunar Frozen Orbits (ELFOs)** avoid this. With the argument of periapsis at 90° or 270°, and eccentricity $$e$$ and inclination $$i$$ (measured from the plane of the Earth's apparent orbit around the Moon) satisfying

$$e^2 + \frac{5}{3}\cos^2 i = 1,$$

the disturbances balance out and the orbit keeps its shape for a long time.

<div class="pnt-demo" data-demo="frozen" data-src="/assets/data/frozen_orbit.json" role="group" aria-label="Animation of a frozen and a non-frozen lunar orbit over 200 days">Loading the interactive figure. It needs JavaScript.</div>

*Two orbits with the same starting size and shape, simulated with [LuPNT](/research/lupnt/). The plane of the frozen orbit turns slowly, but its shape barely changes.*

ELFOs have another advantage. Satellites move slowly near the high point of an elliptical orbit, so a satellite whose high point is over the south spends most of its time in view of the South Pole, where many missions are headed.

Other orbits also have a role. **Halo orbits** around the Earth-Moon L2 point can see both the Earth and the far side, and China has used one to relay signals from its far-side landers.

### 2.2.2 Transfers: Getting From the Earth to the Moon {#transfers-getting-from-the-earth-to-the-moon}
Each satellite first has to reach its orbit. The launcher sends it toward the Moon with a **translunar injection (TLI)**, and near the Moon the satellite brakes with its own engine to be captured. This braking is called **lunar orbit insertion (LOI)**. The velocity change it needs, the $$\Delta V$$, sets how much fuel the satellite must carry.

There are three main types of transfer:

- **Direct transfer.** The satellite flies straight to the Moon in a few days. It arrives fast, so it needs a large braking maneuver.
- **Low-C3 transfer.** The satellite is launched with slightly less energy, circles the Earth several times, and lets repeated passes raise its orbit to the Moon.
- **Low-energy transfer.** The satellite flies far beyond the Moon, to more than 1 million km, where the Sun's gravity slowly changes its orbit. It then falls back and meets the Moon at low speed. GRAIL and SLIM used transfers of this kind.

<div class="pnt-demo" data-demo="transfer" data-src="/assets/data/transfers.json" role="group" aria-label="Animation of a direct, a low-C3, and a low-energy transfer from the Earth to the Moon">Loading the interactive figure. It needs JavaScript.</div>

*Three transfers to the same lunar orbit, computed with the method in [our paper](https://arxiv.org/abs/2510.16030): the path is propagated backward from the Moon, with the gravity of the Earth, Moon, and Sun ([LuPNT](/research/lupnt/) and JPL DE440 for their positions). The view turns with the Sun, which is always on the same side. The paths are to scale, but the Earth and the Moon are enlarged. The target orbit has a semi-major axis of 9,751 km and an inclination of 40°. These are examples, not optimized solutions.*

The launch energy is described by the **C3**, which is twice the orbital energy per unit mass relative to the Earth. It is negative here, because the satellite is still bound to the Earth when it leaves. A higher C3 needs a more powerful rocket, or a lighter satellite. In our trade-off study of frozen orbits, the ranges were:

| | Direct | Low-C3 | Low-energy |
|---|---|---|---|
| Flight time | Up to 7 days | Typically more than 20 days | More than 80 days |
| Insertion $$\Delta V$$ | 500 to 1,000 m/s | More than 300 m/s | Up to 300 m/s |
| Launch energy (C3) | −1.6 to −1.0 km²/s² | Below −2.0 km²/s² | Above −0.8 km²/s² |
{: style="display: table; width: 100%; white-space: normal;"}

No transfer is best in every way. Navigation satellites do not carry a crew, so a flight of three months can be worth the fuel it saves. The target orbit matters too: larger orbits generally need a smaller insertion $$\Delta V$$. We also found no direct transfers to orbits with an inclination above 50° within the range we searched.

### 2.2.3 Constellations: From the South Pole to the Whole Moon {#constellations-from-the-south-pole-to-the-whole-moon}
A constellation is judged on how often users see enough satellites, and on the geometry (DOP) those satellites provide. It will likely be built in stages: first the South Pole, then the whole Moon.

The animation below compares two constellations of 16 satellites with the same 24-hour period. One uses ELFOs that favor the south, and the other uses circular orbits. It plots the geometric DOP (GDOP), which covers both position and time, for a user at the South Pole and one at the equator. Lower is better.

<div class="pnt-demo" data-demo="constellation" data-src="/assets/data/constellations.json" role="group" aria-label="Animation of two lunar constellations and their GDOP at the South Pole and the equator">Loading the interactive plot. It needs JavaScript.</div>

*Simulated with [LuPNT](/research/lupnt/#example-3-comparing-lunar-constellations), using simplified two-body orbits and a 5° elevation mask. Moon map: LOLA topography from [NASA's CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/).*

The ELFOs serve the South Pole best, with 13 or 14 satellites always in view. The circular orbits spread the service more evenly and do better at the equator.

There is no single best design. Higher orbits improve coverage and take less fuel to enter, but they need more transmit power and make orbit determination harder.

Read more: [LunaNet Constellation Design with Staged Development](/research/constellation/) and the [trade-off paper](https://arxiv.org/abs/2510.16030). For transfers, the standard reference is *Low-Energy Lunar Trajectory Design* by Parker and Anderson (2014).

## 2.3 Orbit Determination and Time Synchronization (ODTS) Using GPS {#orbit-determination-using-gps-at-the-moon}
Before satellites can guide users, someone has to know where the satellites are. Tracking them from Earth works, but antenna time is limited. An attractive alternative is to listen to GPS and Galileo from lunar orbit.

These satellites point their antennas at the Earth. Some of the main beam passes the edge of the Earth, and weaker **sidelobe** signals spread wider. Sensitive receivers can track both at the Moon. In 2025, the LuGRE experiment did this in lunar orbit and on the surface for the first time.

<div class="pnt-demo" data-demo="orbit" data-src="/assets/data/orbit_determination.json" role="group" aria-label="Animation of GPS and Galileo signals reaching a lunar satellite, and its position estimate converging">Loading the interactive figure. It needs JavaScript.</div>

*A 13-hour LuPNT simulation of one ELFO satellite, using pseudorange and carrier-phase measurements. Sizes, distances, and orbits are to scale. Only the satellite markers are enlarged. Earth map: [NASA Blue Marble](https://visibleearth.nasa.gov/collection/1484/blue-marble).*

It is harder than using GPS on Earth:
- The signals are very weak, so the measurements are noisy.
- All satellites appear in nearly the same direction, which gives poor geometry.
- Signals that graze the Earth are delayed by the ionosphere and plasmasphere, by more than 100 m in bad cases.
- Relativity affects the clocks and must be modeled.

### 2.3.1 The Plasmasphere: A Cloud of Electrons Around the Earth {#the-plasmasphere-a-cloud-of-electrons-around-the-earth}
The ionosphere is only the dense, lowest layer. Above it, the **plasmasphere** extends for several Earth radii. Its free electrons slow down the ranging code, so the measured distance comes out too long. A user on the ground looks up at a satellite and sees mostly the ionosphere. A receiver at the Moon gets signals that passed by the Earth, so they can cross both layers.

<div class="pnt-demo" data-demo="plasma" data-src="/assets/data/plasmasphere.json" role="group" aria-label="Animation of the electron density around the Earth as geomagnetic activity rises, and the delay it adds to GPS signals">Loading the interactive figure. It needs JavaScript.</div>

*Electron density from the Global Core Plasma Model (GCPM), computed with [LuPNT](/research/lupnt/), for January 2, 2026, with a sunspot number of 50. One slice follows the magnetic equator, and the other runs from the Sun side to the night side. The dashed circle is the size of a GPS orbit. The yellow line is an example signal. The delay is integrated along straight paths in the magnetic equator.*

- **Distance matters most.** The delay falls quickly as the signal path moves away from the Earth. Ignoring signals that pass too low is a simple way to avoid the largest delays, at the cost of fewer measurements.
- **Geomagnetic storms change the shape.** The Kp index measures geomagnetic activity from 0 to 9. When it rises, the outer plasmasphere is stripped away and its edge moves toward the Earth.
- **Two frequencies help.** The delay depends on the frequency, so a receiver that tracks two frequencies can remove most of it, but the combined measurement is noisier.

Read more: [Ionospheric and Plasmaspheric Delay Characterization for Lunar Terrestrial GNSS Receivers](https://navi.ion.org/content/73/1/navi.785)

### 2.3.2 How Accurate Can It Get? {#how-accurate-can-it-get}
Combining these signals with precise carrier-phase measurements and an accurate force model overcomes much of this. In the simulations in my dissertation, the orbit and clock contribution to the position error was 4.5 m in real time and below 3 m after smoothing (RMS).

Read more: [Lunar PNT using GNSS Sidelobe Signals](/research/sidelobe/)

## 2.4 Navigation Messages: Broadcasting the Orbit {#navigation-messages-broadcasting-the-orbit}
Users need each satellite's position at the moment it transmitted, but the satellite can send only a small amount of data. Two kinds of messages do this job:

- The **ephemeris** is precise and valid for hours. It is used to compute position.
- The **almanac** is coarse and valid for weeks. It tells the receiver which satellites to look for.

<div class="pnt-demo" data-demo="ephemeris" data-src="/assets/data/ephemeris.json" role="group" aria-label="Animation comparing ephemeris and almanac errors along a lunar orbit">Loading the interactive figure. It needs JavaScript.</div>

| In this LuPNT example | Ephemeris | Almanac |
|---|---|---|
| Valid for | 6 hours | 15 days |
| Position error | About 1 m or less | Typically 8 km, up to 41 km |
| Pointing error from the South Pole | Negligible | Below 0.3° |
| Size (orbit part only) | About 760 bits | About 360 bits |
{: style="display: table; width: 100%; white-space: normal;"}

The ephemeris describes the orbit very precisely, but only for its own time window. Soon after it expires, its error grows quickly. The almanac is never precise, but it stays useful for weeks.

GPS messages are designed for nearly circular orbits, so they do not fit ELFOs well. For the ephemeris, only about 900 bits are available. Describing the main motion with orbital elements, and the rest with Chebyshev polynomials and Fourier terms, fits a 6-hour arc within this limit with an error below one meter.

Read more: [Almanac and Ephemeris Design for Lunar Satellites](/research/ephemeris/)

## 2.5 Integrity: Knowing When Not to Trust It {#integrity-knowing-when-not-to-trust-it}
Accuracy describes how well a system works on a normal day. **Integrity** is about the bad days: can the system warn users, quickly enough, when it should not be trusted? This matters most when lives depend on it, such as during a crewed landing.

Many things can go wrong. A satellite clock can jump, or a broadcast orbit can be wrong. There are three main ways to catch such faults:

| Who checks | How it works | Challenge at the Moon |
|---|---|---|
| **Monitoring stations** | Receivers at known locations compare the signals with what they expect | Few or no stations on the surface at first, and alerts take time to reach users |
| **The user's receiver** (RAIM) | Extra satellites in view are used to check that all measurements agree | Needs at least five satellites in view to detect a fault, and six to identify the faulty satellite |
| **The satellites themselves** (SAIM) | Satellites compare several onboard clocks, or measure distances to each other and compare them with the predicted orbits | Needs extra clocks or inter-satellite links, and orbit predictions are less accurate than for GPS |
{: style="display: table; width: 100%; white-space: normal;"}

These methods complement each other, and the best mix for the Moon is still an open question. It will likely change as satellites and surface stations are added.

### 2.5.1 A Research Idea: Finding Faults from Shape Alone {#a-research-idea-finding-faults-from-shape-alone}
Part of my Ph.D. asked a more theoretical question about the third approach: can satellites find a faulty clock using *only* the distances between them, without knowing their orbits?

The answer comes from geometry. With enough links, the distances lock the constellation into one rigid shape. A clock jump makes all distances to that satellite wrong, so no shape fits them anymore. Leaving out one satellite at a time then reveals the faulty one.

<div class="pnt-demo" data-demo="rigidity" role="group" aria-label="Animation of clock fault detection with inter-satellite links">Loading the interactive figure. It needs JavaScript.</div>

*An idealized example: six satellites in ELFOs, all linked to each other, with 1 m of range noise. The range errors in red are exaggerated. The test runs in your browser. Values above the limit mean that the distances do not fit together.*

This shows what is possible in principle, but it is not necessarily the best choice for a real lunar system:

- It needs many links between satellites, while early constellations will have few satellites and few links. Missing links can be filled in with predicted orbits, but then orbit errors matter again.
- When all links of the faulty satellite are affected, a conventional statistical test called data snooping detected faults better in our simulations.

Its value is mainly in explaining *when* a fault can be detected from distances at all, and in offering a check that does not depend on orbit predictions.

Read more: [Clock Fault Detection using Inter-Satellite Ranges](/research/rigid_fault/) and the [paper](https://navi.ion.org/content/73/1/navi.764)

{% include primer-nav.html end=true %}

<script src="/assets/js/pnt-demos.js" defer></script>
