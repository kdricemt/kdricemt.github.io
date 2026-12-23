---
layout: single
title: "Lunar PNT Primer"
permalink: /lunar-pnt-primer/
author_profile: true
excerpt: "An introduction to positioning, navigation, and timing on the Moon"
toc: true
toc_label: "Table of Contents"
toc_icon: "cog"
toc_sticky: true
---

How will an astronaut, a rover, or a lander know where it is on the Moon? This primer introduces the ideas behind a "Lunar GPS". It is written for students and engineers who are new to the field, and assumes only basic physics.

It is based on my [Ph.D. dissertation](https://purl.stanford.edu/wx922dp2089), my [defense slides](https://drive.google.com/file/d/12F4G9U7KhhXIy83Cb4gy6SoHh23D9SQV/view), and my [ION GNSS+ 2026 tutorial](https://drive.google.com/file/d/1TKa5Ra1Z5jF_45zmOj2CRrzd3sWLz2Vh/view), which cover each topic in much more depth.

## Why the Moon Needs Navigation
More than 50 years after Apollo, space agencies and companies are returning to the Moon, this time to stay. Precise landing, long rover drives, construction, and rescue all depend on Positioning, Navigation, and Timing (PNT).

Today, most lunar missions are tracked one by one with large antennas on Earth. This does not scale to dozens of users, and it does not work on the far side, where the Earth is never in view. A shared navigation service would let every user compute its own position, as we do with GPS.

## How Satellite Navigation Works
Each navigation satellite broadcasts a signal that says when it was sent and where the satellite was. The receiver measures the travel time and multiplies it by the speed of light to get a distance, called the **pseudorange**:

$$\rho = \|\mathbf{r}_{sat} - \mathbf{r}_{user}\| + c\,(\delta t_{user} - \delta t_{sat}) + \text{errors}$$

A distance to one satellite places you on a sphere around it. Each additional satellite narrows down where you can be:

<div class="pnt-demo" data-demo="positioning" role="group" aria-label="Animation of four spheres meeting at the user's position">Loading the interactive plot. It needs JavaScript.</div>

*Drag to rotate. Not to scale, and the clock error is exaggerated. Moon map: LOLA topography from [NASA's CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/).*

There are four unknowns: three for position and one for the receiver's clock error. The receiver therefore needs **at least four satellites**. Two things set the accuracy:

- **How good each measurement is.** This includes the satellite's own orbit and clock errors, called the signal-in-space error. One nanosecond of clock error is about 30 cm of range error.
- **How the satellites are spread across the sky.** This is measured by the dilution of precision (DOP). A lower DOP is better.

To make this work, a navigation system has to solve four problems, which are the topics of my dissertation: where to put the satellites, how to know their orbits and clocks, how to broadcast that information, and how to detect faults.

## What Is Different at the Moon

| | GPS at the Earth | Navigation at the Moon |
|---|---|---|
| Satellites | About 30 | A handful at first |
| Orbits | Nearly circular, 20,200 km altitude | Often highly elliptical |
| Main orbit disturbance | Earth's oblateness | Earth's gravity at high altitude, the Moon's uneven gravity at low altitude |
| Ground monitoring | Global network of stations | Few or no stations on the lunar surface |
| Satellite clocks | Large, very stable atomic clocks | Limited by size, weight, and power |
| Time and coordinates | Well-established standards | Standards still being defined |
{: style="display: table; width: 100%; white-space: normal;"}

## LunaNet and LANS
**LunaNet** is a framework of common standards for lunar communication and navigation, developed by NASA, ESA, and JAXA. Its navigation part is the **Lunar Augmented Navigation Service (LANS)**, the "Lunar GPS". Several providers contribute satellites that work together:

- **LCRNS** (Lunar Communications Relay and Navigation Systems), led by NASA
- **LCNS** (Lunar Communication and Navigation Services), led by ESA
- **LNSS** (Lunar Navigation Satellite System), led by JAXA

All of them broadcast the same signal, the **Augmented Forward Signal (AFS)**, in S-band at 2492.028 MHz. A receiver can then combine satellites from different providers, just as a phone combines GPS and Galileo.

## Orbits: Staying Above the Moon
Low lunar orbits are disturbed by the Moon's lumpy gravity field. Above roughly 2,000 km altitude, Earth's gravity becomes the main disturbance. It slowly stretches many orbits until they hit the surface.

**Elliptical Lunar Frozen Orbits (ELFOs)** avoid this. With the argument of periapsis at 90° or 270°, and eccentricity $$e$$ and inclination $$i$$ (measured from the plane of the Earth's apparent orbit around the Moon) satisfying

$$e^2 + \frac{5}{3}\cos^2 i = 1,$$

the disturbances balance out and the orbit keeps its shape for a long time.

<div class="pnt-demo" data-demo="frozen" data-src="/assets/data/frozen_orbit.json" role="group" aria-label="Animation of a frozen and a non-frozen lunar orbit over 200 days">Loading the interactive figure. It needs JavaScript.</div>

*Two orbits with the same starting size and shape, simulated with [LuPNT](/research/lupnt/). The plane of the frozen orbit turns slowly, but its shape barely changes.*

ELFOs have another advantage. Satellites move slowly near the high point of an elliptical orbit, so a satellite whose high point is over the south spends most of its time in view of the South Pole, where many missions are headed.

Other orbits also have a role. **Halo orbits** around the Earth-Moon L2 point can see both the Earth and the far side, and China has used one to relay signals from its far-side landers.

## Constellations: From the South Pole to the Whole Moon
A constellation is judged on how often users see enough satellites, and on the geometry (DOP) those satellites provide. It will likely be built in stages: first the South Pole, then the whole Moon.

Elliptical orbits that favor the south serve the South Pole best, while circular orbits spread the service over the whole Moon. This [3D animation](/research/lupnt/#example-3-comparing-lunar-constellations) compares the two. There is no single best design. Higher orbits improve coverage and take less fuel to enter, but they need more transmit power and make orbit determination harder.

Read more: [LunaNet Constellation Design with Staged Development](/research/constellation/)

## Reference Frames: Where Is "Here" on the Moon?
Coordinates only mean something within a reference frame. Lunar navigation uses two kinds.

**Inertial frames** do not rotate with respect to distant stars. They are used to compute orbits. There is one centered on the solar system's center of mass (BCRS), one on the Earth (GCRS), and one on the Moon (LCRS). The International Astronomical Union adopted the lunar one in 2024.

**Moon-fixed frames** rotate with the Moon. They are used for maps and surface positions. There are two:

| | Principal Axis (PA) | Mean Earth (ME) |
|---|---|---|
| Axes follow | The Moon's moments of inertia | The mean Earth direction and mean rotation axis |
| Used for | Gravity fields and orbit computation | Maps, terrain models, and landing sites |
{: style="display: table; width: 100%; white-space: normal;"}

The two differ by a small fixed rotation, which moves a point on the surface by about 860 m. Mixing them up is an easy way to miss a landing site. Which one should become the international standard is still being debated.

## Time: Clocks Tick Faster on the Moon
According to general relativity, clocks tick faster in weaker gravity. Lunar time gains about **56 microseconds per day** on Earth time. At the speed of light, that corresponds to about 17 km, so a lunar navigation system needs its own time scale and an accurate link to time on Earth.

<div style="text-align: center;">
<img src = "/images/lunar_time/header.svg" alt="Satellites broadcast the AFS signal to clocks on the lunar surface, with time transfer links to Earth" style="width:100%; max-width:640px;">
</div>
<br>

Lunar Time (TL) is meant to follow an ideal clock at a reference height on the Moon, as Terrestrial Time (TT) does at sea level on Earth. Its exact definition, and whether to realize it with clocks on the surface or in orbit, are still open questions.

Read more: [Lunar Time Scales](/research/lunar_time/)

## Orbit Determination: Using GPS at the Moon
Before satellites can guide users, someone has to know where the satellites are. Tracking them from Earth works, but antenna time is limited. An attractive alternative is to listen to GPS and Galileo from lunar orbit.

These satellites point their antennas at the Earth. Some of the main beam passes the edge of the Earth, and weaker **sidelobe** signals spread wider. Sensitive receivers can track both at the Moon. In 2025, the LuGRE experiment did this in lunar orbit and on the surface for the first time.

<div class="pnt-demo" data-demo="orbit" data-src="/assets/data/orbit_determination.json" role="group" aria-label="Animation of GPS and Galileo signals reaching a lunar satellite, and its position estimate converging">Loading the interactive figure. It needs JavaScript.</div>

*A 13-hour LuPNT simulation of one ELFO satellite, using pseudorange and carrier-phase measurements. The Earth-Moon distance is shortened, so the straight signal paths look curved. The Moon and the satellite's orbit are enlarged two times. Earth map: [NASA Blue Marble](https://visibleearth.nasa.gov/collection/1484/blue-marble).*

It is harder than using GPS on Earth:
- The signals are very weak, so the measurements are noisy.
- All satellites appear in nearly the same direction, which gives poor geometry.
- Signals that graze the Earth are delayed by the ionosphere and plasmasphere, by more than 100 m in bad cases.
- Relativity affects the clocks and must be modeled.

Combining these signals with precise carrier-phase measurements and an accurate force model overcomes much of this. In the simulations in my dissertation, the orbit and clock contribution to the position error was 4.5 m in real time and below 3 m after smoothing (RMS).

Read more: [Lunar PNT using GNSS Sidelobe Signals](/research/sidelobe/)

## Navigation Messages: Broadcasting the Orbit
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

## Integrity: Knowing When Not to Trust It
A satellite clock can suddenly jump, and every user relying on it would then get a wrong position without any warning. On Earth, ground stations watch for this. The Moon has few or none.

One solution is to let the satellites check each other. If they measure the distances between themselves, a faulty clock makes those distances inconsistent with any possible arrangement of the satellites. With enough links, the faulty satellite can be identified without a ground station.

<div class="pnt-demo" data-demo="rigidity" role="group" aria-label="Animation of clock fault detection with inter-satellite links">Loading the interactive figure. It needs JavaScript.</div>

*Six satellites in ELFOs, with 1 m of range noise. The range errors in red are exaggerated. The test is the one from my [paper](https://navi.ion.org/content/73/1/navi.764), and it runs in your browser. Values above the limit mean that the distances do not fit together.*

Read more: [Clock Jump Detection using Inter-Satellite Ranging](/research/rigid_fault/)

## Open Questions
- Which Moon-fixed frame and which definition of lunar time will become the standard?
- How should lunar time be realized, with clocks on the surface or in orbit?
- How can different providers guarantee that their satellites work together safely?
- How should the system grow from a few satellites to a global service?

## Glossary

| Term | Meaning |
|---|---|
| AFS | Augmented Forward Signal, the common navigation signal of LunaNet |
| DOP | Dilution of precision, the effect of satellite geometry on accuracy |
| ELFO | Elliptical Lunar Frozen Orbit |
| GNSS | Global Navigation Satellite System, such as GPS or Galileo |
| LANS | Lunar Augmented Navigation Service, the "Lunar GPS" |
| LCRS | Lunar Celestial Reference System, the Moon-centered inertial system |
| ODTS | Orbit determination and time synchronization |
| PA / ME | Principal Axis and Mean Earth, the two Moon-fixed frames |
| Perilune / apolune | The lowest and highest points of a lunar orbit |
| SISE | Signal-in-space error, caused by satellite orbit and clock errors |
| TT / TL | Terrestrial Time and Lunar Time |
{: style="display: table; width: 100%; white-space: normal;"}

## Where to Go Next
- **Go deeper:** my [dissertation](https://purl.stanford.edu/wx922dp2089) covers all of these topics with full derivations and references. Chapter 2 is a good starting point for frames, time, and orbits.
- **Try it yourself:** the [LuPNT examples](/research/lupnt/) show how to simulate orbits, lunar time, and constellations yourself.
- **Read the papers:** see my [publications](/publications/).

*The views on this page are my own and do not necessarily reflect those of Intuitive Machines. The content is based on publicly available sources. Where it differs from official standards, the standards take precedence.*

<script src="/assets/js/pnt-demos.js" defer></script>
