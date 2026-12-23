---
layout: single
title: "Lunar PNT Primer"
description: "How a Lunar GPS works: an introduction to orbits, reference frames, time, and integrity on the Moon, with interactive 3D animations."
permalink: /lunar-pnt-primer/
header:
  og_image: social/lunar_pnt_primer.jpg
author_profile: true
excerpt: "An introduction to positioning, navigation, and timing on the Moon"
toc: true
toc_label: "Table of Contents"
toc_icon: "cog"
toc_sticky: true
---

How will an astronaut, a rover, or a lander know where it is on the Moon? This primer introduces the ideas behind a "Lunar GPS". It is written for students and engineers who are new to the field, and assumes only basic physics.

It is based on my [Ph.D. dissertation](https://purl.stanford.edu/wx922dp2089), my [defense slides](https://drive.google.com/file/d/12F4G9U7KhhXIy83Cb4gy6SoHh23D9SQV/view), and my [ION GNSS+ 2026 tutorial](https://drive.google.com/file/d/1TKa5Ra1Z5jF_45zmOj2CRrzd3sWLz2Vh/view), which cover each topic in much more depth.

## Why the Moon Needs a Dedicated Navigation System
More than 50 years after Apollo, space agencies and companies are returning to the Moon, this time to stay. Precise landing, long rover drives, construction, and rescue all depend on Positioning, Navigation, and Timing (PNT).

Today, most lunar missions are tracked one by one with large antennas on Earth. This does not scale to dozens of users, and it does not work on the far side, where the Earth is never in view. A shared navigation service would let every user compute its own position, as we do with GPS.

## How Satellite Navigation Works
Each navigation satellite broadcasts a signal that says when it was sent and where the satellite was. The receiver measures the travel time and multiplies it by the speed of light to get a distance, called the **pseudorange**:

$$\rho = \|\mathbf{r}_{sat} - \mathbf{r}_{user}\| + c\,(\delta t_{user} - \delta t_{sat}) + \text{errors}$$

A distance to one satellite places you on a sphere around it. Each additional satellite narrows down where you can be:

<div class="pnt-demo" data-demo="positioning" role="group" aria-label="Animation of four spheres meeting at the user's position">Loading the interactive plot. It needs JavaScript.</div>

*Drag to rotate. Not to scale, and the clock error is exaggerated. Moon map: LOLA topography from [NASA's CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/).*

There are four unknowns: three for position and one for the receiver's clock error. The receiver therefore needs **at least four satellites**. Two things set the accuracy:

- **How good each measurement is.** This includes the signal-in-space error (SISE): the difference between a satellite's true orbit and clock and the estimates it broadcasts. A clock offset does no harm if it is known and corrected. What matters is the estimation error: one nanosecond of it adds about 30 cm of range error.
- **How the satellites are spread across the sky.** This is measured by the dilution of precision (DOP). A lower DOP is better.

To make this work, a navigation system has to solve four problems, which are the topics of my dissertation: where to put the satellites, how to know their orbits and clocks, how to broadcast that information, and how to detect faults.

GPS has solved all four for users on Earth. The next four sections follow its signal from the ground stations to your phone.

### GPS Step 1: Finding the Orbits and Clocks
A GPS satellite does not know its own orbit precisely. The ground does this work, in a process called **orbit determination and time synchronization (ODTS)**. The [GPS control segment](https://www.gps.gov/control-segment) has 16 monitoring stations around the world, a master control station with a backup, and 11 antennas for sending commands and data. They work in a loop:

1. **Measure.** The monitoring stations track every satellite in view. They measure pseudoranges and carrier phases on two frequencies, which removes most of the ionospheric delay.
2. **Estimate.** This is positioning in reverse. The station locations are known precisely, so the unknowns are the satellite orbits and clocks. The master control station estimates them with a Kalman filter. It combines the measurements with a model of the forces on each satellite, such as gravity and sunlight pressure. The filter also estimates the station clocks.
3. **Predict.** Users need the orbit and clock *now*, not after processing. The filter results are therefore extrapolated into the future.
4. **Upload.** The predictions are sent to each satellite, normally at least once a day. The satellite stores them and broadcasts them piece by piece.

<div class="pnt-demo" data-demo="gps-ground" role="group" aria-label="Animation of the GPS ground network measuring, estimating, predicting, and uploading a satellite orbit">Loading the interactive figure. It needs JavaScript.</div>

*The 16 monitoring stations are at their [approximate real locations](https://archive.gps.gov/systems/gps/control/). The Earth and the orbits are to scale, with a simplified constellation of 24 satellites. Orbit errors are strongly exaggerated.*

The satellite clocks also need a common reference. **GPS Time** is computed from the atomic clocks on the satellites and at the ground stations, and is kept close to UTC, apart from leap seconds. The satellite clocks are not constantly reset to match it. Instead, their offsets are estimated and broadcast, and the receiver corrects for them.

Predictions get worse with time, mostly because clocks drift randomly. Stable atomic clocks and frequent uploads keep the resulting range error small, typically below one meter.

### GPS Step 2: Broadcasting the Signal
Every satellite transmits continuously towards the Earth. The numbers here are for the oldest civil signal, L1 C/A. Newer signals follow the same idea. The signal has three layers:

| Layer | What it is | What it is for |
|---|---|---|
| **Carrier** | A radio wave at 1575.42 MHz, with a wavelength of 19 cm | Carries the signal, and allows very precise tracking |
| **Ranging code** | A known sequence of 1,023 "chips" (+1 or −1) that repeats every millisecond. Each satellite has its own code | Tells the satellites apart, and measures the travel time |
| **Navigation message** | Data at 50 bits per second | Contains the transmission time, ephemeris, clock corrections, health status, and almanac |
{: style="display: table; width: 100%; white-space: normal;"}

<div class="pnt-demo" data-demo="gps-signal" role="group" aria-label="Animation of the navigation message, ranging code, and carrier combined into one signal">Loading the interactive figure. It needs JavaScript.</div>

*The message and the code flip the sign of the carrier wave. Not to scale: in the real signal, one chip contains 1,540 carrier waves, and one message bit contains 20,460 chips.*

All satellites use the same frequency at the same time. This works because their codes look like random noise to each other, so a receiver that searches for one code barely sees the others.

The satellite normally switches to a new ephemeris every two hours. The [Navigation Messages](#navigation-messages-broadcasting-the-orbit) section explains what it contains.

### GPS Step 3: Tracking the Signal and Computing the Pseudorange
When the signal reaches the ground, it is far weaker than the receiver's own noise. The receiver finds it by **correlation**: it creates a copy of the satellite's code, shifts it in time, multiplies it with the incoming signal, and adds up the result. When the two line up, the sum shows a sharp peak. This happens in three stages:

1. **Acquisition.** The receiver tries different code shifts and frequencies until it finds a peak. The frequency must be searched because the motion of the satellite causes a Doppler shift of up to about 5 kHz.
2. **Tracking.** Two feedback loops follow the peak as the satellite moves. The *delay lock loop* keeps the code aligned, by comparing copies that are slightly early and slightly late. The *phase lock loop* follows the carrier.
3. **Decoding.** With the signal locked, the receiver reads the navigation message bit by bit.

<div class="pnt-demo" data-demo="gps-tracking" role="group" aria-label="Animation of a receiver finding the code, tracking it, and computing the pseudorange">Loading the interactive figure. It needs JavaScript.</div>

*The search uses the real code of GPS satellite 1, with simulated noise that is eight times larger than the signal. The result adds up four milliseconds of signal. It is computed in your browser.*

The aligned code tells the receiver *when the signal it hears right now was sent*. It works like reading a clock with several hands:

$$\begin{aligned} t_{sent} = {} & \underbrace{t_{message}}_{\text{time stamp, every 6 s}} + \underbrace{20\,\text{ms} \times N_{bits}}_{\text{whole bits}} \\ & + \underbrace{1\,\text{ms} \times N_{codes}}_{\text{whole codes}} + \underbrace{\tau}_{\text{code shift}} \end{aligned}$$

The first three terms are found by counting from the last time stamp in the message. The code shift $$\tau$$ is less than 1 ms, and comes from the delay lock loop. The pseudorange is then the difference between the receive and transmit times, multiplied by the speed of light:

$$\rho = c\,(t_{received} - t_{sent})$$

The travel time is about 67 to 86 ms. One chip is 293 m long, but the loop can align the codes to about a hundredth of a chip or better, so the pseudorange is precise to a few meters or less.

It is called a *pseudo*range because $$t_{received}$$ is read from the receiver's cheap clock. An error of one microsecond adds 300 m. Fortunately, this error is the same for all satellites, so it can be solved for as the fourth unknown.

Finally, the receiver:
- computes the position of each satellite at $$t_{sent}$$ from the ephemeris
- corrects the satellite clock error, relativistic effects, and the delays in the ionosphere and troposphere
- solves for its position and clock error, usually with least squares or a Kalman filter

The carrier can also be used for ranging. Its phase can be measured to a few millimeters, hundreds of times better than the code. However, the receiver cannot tell how many whole wavelengths lie between it and the satellite. High-precision methods solve for this unknown number, or use only the *change* in phase over time.

### GPS Step 4: Detecting Faults
Sometimes a satellite clock jumps, or a bad upload reaches a satellite. If nobody notices, users compute a wrong position without knowing it. GPS and its users have several layers of protection:

- **The satellite** checks itself. When it detects certain problems, it stops sending a usable signal.
- **The control segment** compares the measurements of the monitoring stations with its predictions. If a satellite misbehaves, operators mark it as *unhealthy* in the navigation message, and receivers stop using it. This can take minutes or longer, which is too slow for a landing aircraft.
- **Augmentation systems (SBAS)**, such as WAAS in the United States and EGNOS in Europe, have their own dense station networks. They send corrections, error bounds, and warnings through geostationary satellites. The warning must reach the aircraft [within about six seconds](https://web.stanford.edu/group/scpnt/gpslab/pubs/books/Chapter14SBAS.pdf).
- **The receiver** can check the satellites against each other, which is called **receiver autonomous integrity monitoring (RAIM)**. Four satellites always give a solution, even if one of them is wrong. With five or more, the measurements must agree with each other. If the leftover errors (residuals) are too large, something is wrong.

<div class="pnt-demo" data-demo="gps-fault" role="group" aria-label="Animation of a receiver detecting a faulty satellite from the residuals">Loading the interactive figure. It needs JavaScript.</div>

*A real least-squares solution, computed in your browser, with 1 m of measurement noise. The alarm limit is set for a false alarm in 0.1% of the tests.*

Notice how much of this depends on the ground: stations with known positions, all around the world, watching every satellite. This is exactly what the Moon does not have yet.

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
**[LunaNet](https://www.nasa.gov/humans-in-space/lunanet-empowering-artemis-with-communications-and-navigation-interoperability/)** is a framework of common standards for lunar communication and navigation, developed by NASA, ESA, and JAXA. The standards are published in the [LunaNet Interoperability Specification](https://www.nasa.gov/directorates/somd/space-communications-navigation-program/lunanet-interoperability-specification/). Its navigation part is the **Lunar Augmented Navigation Service (LANS)**, the "Lunar GPS". Several systems contribute satellites that work together, and each agency has chosen a company to build the first ones:

| System | Agency | First provider |
|---|---|---|
| **[LCRNS](https://www.nasa.gov/goddard/esc/lcrns/)**: Lunar Communications Relay and Navigation Systems | NASA | [Intuitive Machines](https://www.intuitivemachines.com/connect/orbital-segment), [selected in 2024](https://www.nasa.gov/news-release/nasa-selects-lunar-relay-contractor-for-near-space-network-services/) |
| **[LCNS](https://www.esa.int/Applications/Connectivity_and_Secure_Communications/ESA_s_Moonlight_programme_Pioneering_the_path_for_lunar_exploration)**: Lunar Communications and Navigation Services, part of the Moonlight program | ESA | A consortium led by [Telespazio](https://www.telespazio.com/en), under contract since 2024 |
| **[LNSS](https://arkedgespace.com/en/news/2026-07-08_lnss)**: Lunar Navigation Satellite System | JAXA | [ArkEdge Space](https://arkedgespace.com/en), [selected in 2024](https://arkedgespace.com/en/news/2024-11-29_jaxaspacestrategyfund_lnss) to develop a demonstration satellite |
{: style="display: table; width: 100%; white-space: normal;"}

*Providers as of December 2026.*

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

The animation below compares two constellations of 16 satellites with the same 24-hour period. One uses ELFOs that favor the south, and the other uses circular orbits. It plots the geometric DOP (GDOP), which covers both position and time, for a user at the South Pole and one at the equator. Lower is better.

<div class="pnt-demo" data-demo="constellation" data-src="/assets/data/constellations.json" role="group" aria-label="Animation of two lunar constellations and their GDOP at the South Pole and the equator">Loading the interactive plot. It needs JavaScript.</div>

*Simulated with [LuPNT](/research/lupnt/#example-3-comparing-lunar-constellations), using simplified two-body orbits and a 5° elevation mask. Moon map: LOLA topography from [NASA's CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/).*

The ELFOs serve the South Pole best, with 13 or 14 satellites always in view. The circular orbits spread the service more evenly and do better at the equator.

There is no single best design. Higher orbits improve coverage and take less fuel to enter, but they need more transmit power and make orbit determination harder.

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

The animation below shows how the PA frame moves relative to the inertial frame:

<div class="pnt-demo" data-demo="frames" data-src="/assets/data/reference_frames.json" role="group" aria-label="Animation of the Moon-fixed principal axis frame moving relative to the inertial frame">Loading the interactive figure. It needs JavaScript.</div>

*Moon orientation from the JPL DE440 ephemeris, computed with [LuPNT](/research/lupnt/). Both frames are centered on the Moon. The inertial axes are aligned with the Earth's equator, so the Moon appears tilted.*

- **Over a month**, the PA frame turns once every 27.3 days, the same time the Moon takes to orbit the Earth. This is why we always see the same side. The match is not perfect: the orbit is elliptical and tilted, so the Earth swings by about 7° around the PA X axis. This apparent wobble is called **libration**.
- **Over 18.6 years**, the pole itself slowly traces a circle, tilted by about 1.5° from the ecliptic pole.

A receiver on the surface has to apply this rotation to combine satellite orbits (inertial) with map positions (Moon-fixed).

The ME frame turns together with the PA frame, but the two differ by a small fixed rotation, which moves a point on the surface by about 860 m. Mixing them up is an easy way to miss a landing site. Which one should become the international standard is still being debated.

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

*A 13-hour LuPNT simulation of one ELFO satellite, using pseudorange and carrier-phase measurements. Sizes, distances, and orbits are to scale. Only the satellite markers are enlarged. Earth map: [NASA Blue Marble](https://visibleearth.nasa.gov/collection/1484/blue-marble).*

It is harder than using GPS on Earth:
- The signals are very weak, so the measurements are noisy.
- All satellites appear in nearly the same direction, which gives poor geometry.
- Signals that graze the Earth are delayed by the ionosphere and plasmasphere, by more than 100 m in bad cases.
- Relativity affects the clocks and must be modeled.

### The Plasmasphere: A Cloud of Electrons Around the Earth
The ionosphere is only the dense, lowest layer. Above it, the **plasmasphere** extends for several Earth radii. Its free electrons slow down the ranging code, so the measured distance comes out too long. A user on the ground looks up at a satellite and sees mostly the ionosphere. A receiver at the Moon gets signals that passed by the Earth, so they can cross both layers.

<div class="pnt-demo" data-demo="plasma" data-src="/assets/data/plasmasphere.json" role="group" aria-label="Animation of the electron density around the Earth as geomagnetic activity rises, and the delay it adds to GPS signals">Loading the interactive figure. It needs JavaScript.</div>

*Electron density from the Global Core Plasma Model (GCPM), computed with [LuPNT](/research/lupnt/), for January 2, 2026, with a sunspot number of 50. One slice follows the magnetic equator, and the other runs from the Sun side to the night side. The dashed circle is the size of a GPS orbit. The yellow line is an example signal. The delay is integrated along straight paths in the magnetic equator.*

- **Distance matters most.** The delay falls quickly as the signal path moves away from the Earth. Ignoring signals that pass too low is a simple way to avoid the largest delays, at the cost of fewer measurements.
- **Geomagnetic storms change the shape.** The Kp index measures geomagnetic activity from 0 to 9. When it rises, the outer plasmasphere is stripped away and its edge moves toward the Earth.
- **Two frequencies help.** The delay depends on the frequency, so a receiver that tracks two frequencies can remove most of it, but the combined measurement is noisier.

Read more: [Ionospheric and Plasmaspheric Delay Characterization for Lunar Terrestrial GNSS Receivers](https://navi.ion.org/content/73/1/navi.785)

### How Accurate Can It Get?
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
Accuracy describes how well a system works on a normal day. **Integrity** is about the bad days: can the system warn users, quickly enough, when it should not be trusted? This matters most when lives depend on it, such as during a crewed landing.

Many things can go wrong. A satellite clock can jump, or a broadcast orbit can be wrong. There are three main ways to catch such faults:

| Who checks | How it works | Challenge at the Moon |
|---|---|---|
| **Monitoring stations** | Receivers at known locations compare the signals with what they expect | Few or no stations on the surface at first, and alerts take time to reach users |
| **The user's receiver** (RAIM) | Extra satellites in view are used to check that all measurements agree | Needs at least five satellites in view to detect a fault, and six to identify the faulty satellite |
| **The satellites themselves** (SAIM) | Satellites compare several onboard clocks, or measure distances to each other and compare them with the predicted orbits | Needs extra clocks or inter-satellite links, and orbit predictions are less accurate than for GPS |
{: style="display: table; width: 100%; white-space: normal;"}

These methods complement each other, and the best mix for the Moon is still an open question. It will likely change as satellites and surface stations are added.

### A Research Idea: Finding Faults from Shape Alone
Part of my Ph.D. asked a more theoretical question about the third approach: can satellites find a faulty clock using *only* the distances between them, without knowing their orbits?

The answer comes from geometry. With enough links, the distances lock the constellation into one rigid shape. A clock jump makes all distances to that satellite wrong, so no shape fits them anymore. Leaving out one satellite at a time then reveals the faulty one.

<div class="pnt-demo" data-demo="rigidity" role="group" aria-label="Animation of clock fault detection with inter-satellite links">Loading the interactive figure. It needs JavaScript.</div>

*An idealized example: six satellites in ELFOs, all linked to each other, with 1 m of range noise. The range errors in red are exaggerated. The test runs in your browser. Values above the limit mean that the distances do not fit together.*

This shows what is possible in principle, but it is not necessarily the best choice for a real lunar system:

- It needs many links between satellites, while early constellations will have few satellites and few links. Missing links can be filled in with predicted orbits, but then orbit errors matter again.
- When all links of the faulty satellite are affected, a conventional statistical test called data snooping detected faults better in our simulations.

Its value is mainly in explaining *when* a fault can be detected from distances at all, and in offering a check that does not depend on orbit predictions.

Read more: [Clock Fault Detection using Inter-Satellite Ranges](/research/rigid_fault/) and the [paper](https://navi.ion.org/content/73/1/navi.764)

## Open Questions
- Which Moon-fixed frame and which definition of lunar time will become the standard?
- How should lunar time be realized, with clocks on the surface or in orbit?
- How can different providers guarantee that their satellites work together safely?
- How should the system grow from a few satellites to a global service?

## LuPNT: The Simulator Behind the Figures
Most of the simulations on this page were made with [LuPNT](/research/lupnt/), an open-source C++/Python library for lunar PNT research that I helped develop at the [Stanford NAV Lab](https://navlab.stanford.edu/). It covers orbits, reference frames, time scales, GNSS signals at the Moon, and orbit determination. The code is [on GitHub](https://github.com/Stanford-NavLab/LuPNT).

I have not been actively maintaining the repository since I left Stanford. For its latest status, please contact the members of the [NAV Lab](https://navlab.stanford.edu/).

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
| RAIM | Receiver autonomous integrity monitoring, a consistency check between satellites done by the receiver |
| SBAS | Satellite-based augmentation system, such as WAAS or EGNOS |
| SISE | Signal-in-space error, the error in the broadcast estimates of a satellite's orbit and clock |
| TT / TL | Terrestrial Time and Lunar Time |
{: style="display: table; width: 100%; white-space: normal;"}

## Where to Go Next
- **Go deeper:** my [dissertation](https://purl.stanford.edu/wx922dp2089) covers all of these topics with full derivations and references. Chapter 2 is a good starting point for frames, time, and orbits.
- **Try it yourself:** the [LuPNT examples](/research/lupnt/) show how to simulate orbits, lunar time, and constellations yourself.
- **Read the papers:** see my [publications](/publications/).

*The views on this page are my own and do not necessarily reflect those of Intuitive Machines. The content is based on publicly available sources. Where it differs from official standards, the standards take precedence.*

<script src="/assets/js/pnt-demos.js" defer></script>
