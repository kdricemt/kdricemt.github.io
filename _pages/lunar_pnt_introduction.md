---
layout: single
title: "Introduction: How Satellite Navigation Works"
description: "How GPS works on Earth, from ground stations and signals to pseudoranges and fault detection, and what changes at the Moon."
permalink: /lunar-pnt-primer/introduction/
header:
  og_image: social/lunar_pnt_primer.jpg
author_profile: true
toc: true
toc_label: "On this page"
toc_icon: "cog"
toc_sticky: true
---

{% include primer-nav.html %}

This first part explains why the Moon needs its own navigation system, how GPS works on Earth, and what is different at the Moon.

## 1.1 Why the Moon Needs a Dedicated Navigation System {#why-the-moon-needs-a-dedicated-navigation-system}
More than 50 years after Apollo, space agencies and companies are returning to the Moon, this time to stay. Precise landing, long rover drives, construction, and rescue all depend on Positioning, Navigation, and Timing (PNT).

Today, most lunar missions are tracked one by one with large antennas on Earth. This does not scale to dozens of users, and it does not work on the far side, where the Earth is never in view. A shared navigation service would let every user compute its own position, as we do with GPS.

## 1.2 How Satellite Navigation Works {#how-satellite-navigation-works}
Each navigation satellite broadcasts a signal that says when it was sent and where the satellite was. The receiver measures the travel time and multiplies it by the speed of light to get a distance, called the **pseudorange**:

$$\rho = \|\mathbf{r}_{sat} - \mathbf{r}_{user}\| + c\,(\delta t_{user} - \delta t_{sat}) + \text{errors}$$

A distance to one satellite places you on a sphere around it. Each additional satellite narrows down where you can be:

<div class="pnt-demo" data-demo="positioning" role="group" aria-label="Animation of four spheres meeting at the user's position">Loading the interactive plot. It needs JavaScript.</div>

*Drag to rotate. Not to scale, and the clock error is exaggerated. Moon map: LOLA topography from [NASA's CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/).*

There are four unknowns: three for position and one for the receiver's clock error. The receiver therefore needs **at least four satellites**. Two things set the accuracy:

- **How good each measurement is.** This includes the signal-in-space error (SISE): the difference between a satellite's true orbit and clock and the estimates it broadcasts. A clock offset does no harm if it is known and corrected. What matters is the estimation error: one nanosecond of it adds about 30 cm of range error.
- **How the satellites are spread across the sky.** This is measured by the dilution of precision (DOP). A lower DOP is better.

To make this work, a navigation system has to solve four problems, which are the topics of my dissertation: where to put the satellites, how to know their orbits and clocks, how to broadcast that information, and how to detect faults.

GPS has solved all four for users on Earth. The next five steps follow it from the launch pad to your phone.

### 1.2.1 GPS Step 1: Deploying the Satellites {#gps-step-1-deploying-the-satellites}
Before anything else, the satellites have to be in the right places. The [GPS constellation](https://www.gps.gov/space-segment) is built around 24 positions, called **slots**: six orbital planes with four slots each, at an altitude of about 20,200 km and an inclination of 55°. Each satellite circles the Earth twice a day. With all slots filled, users can see at least four satellites from almost anywhere on Earth.

Every satellite goes through the same stages:

1. **Launch.** A rocket carries the satellite into an elliptical **transfer orbit**. For recent GPS III satellites, it reaches from about 400 km up to 20,200 km.
2. **Raise the orbit.** The satellite fires its own engine near the high point. This lifts the low point until the orbit is circular.
3. **Test and join.** The satellite is tested in orbit for a few weeks and moved to its slot. Receivers only use it once its signal is marked as healthy.
4. **Replace.** Satellites wear out after a decade or more, so deployment never really ends. About 31 satellites are kept in operation, so a failure does not leave a gap.

<div class="pnt-demo" data-demo="gps-deploy" role="group" aria-label="Animation of a GPS satellite launch, orbit raising, and the constellation filling up, with the share of the Earth that sees four satellites">Loading the interactive figure. It needs JavaScript.</div>

*The Earth and the orbits are to scale, but the timing is not, and the Earth's rotation is not shown. The constellation has 24 evenly spaced satellites, and the order of filling is only an example. The share is computed in your browser, averaged over one orbit, for satellites more than 5° above the horizon.*

The altitude is a compromise. From higher up, each satellite covers more of the Earth, so fewer are needed, but the signal has to travel farther. The Moon needs its own answer to this question, as Part 2 shows for [orbits](/lunar-pnt-primer/components/#orbits-staying-above-the-moon) and [constellations](/lunar-pnt-primer/components/#constellations-from-the-south-pole-to-the-whole-moon).

### 1.2.2 GPS Step 2: Finding the Orbits and Clocks {#gps-step-2-finding-the-orbits-and-clocks}
A GPS satellite does not know its own orbit precisely. The ground does this work, in a process called **orbit determination and time synchronization (ODTS)**. The [GPS control segment](https://www.gps.gov/control-segment) has 16 monitoring stations around the world, a master control station with a backup, and 11 antennas for sending commands and data. They work in a loop:

1. **Measure.** The monitoring stations track every satellite in view. They measure pseudoranges and carrier phases on two frequencies, which removes most of the ionospheric delay.
2. **Estimate.** This is positioning in reverse. The station locations are known precisely, so the unknowns are the satellite orbits and clocks. The master control station estimates them with a Kalman filter. It combines the measurements with a model of the forces on each satellite, such as gravity and sunlight pressure. The filter also estimates the station clocks.
3. **Predict.** Users need the orbit and clock *now*, not after processing. The filter results are therefore extrapolated into the future.
4. **Upload.** The predictions are sent to each satellite, normally at least once a day. The satellite stores them and broadcasts them piece by piece.

<div class="pnt-demo" data-demo="gps-ground" role="group" aria-label="Animation of the GPS ground network measuring, estimating, predicting, and uploading a satellite orbit">Loading the interactive figure. It needs JavaScript.</div>

*The 16 monitoring stations are at their [approximate real locations](https://archive.gps.gov/systems/gps/control/). The Earth and the orbits are to scale, with a simplified constellation of 24 satellites. Orbit errors are strongly exaggerated.*

The satellite clocks also need a common reference. **GPS Time** is computed from the atomic clocks on the satellites and at the ground stations, and is kept close to UTC, apart from leap seconds. The satellite clocks are not constantly reset to match it. Instead, their offsets are estimated and broadcast, and the receiver corrects for them.

Predictions get worse with time, mostly because clocks drift randomly. Stable atomic clocks and frequent uploads keep the resulting range error small, typically below one meter.

### 1.2.3 GPS Step 3: Broadcasting the Signal {#gps-step-3-broadcasting-the-signal}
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

The satellite normally switches to a new ephemeris every two hours. [Navigation Messages](/lunar-pnt-primer/components/#navigation-messages-broadcasting-the-orbit) in Part 2 explains what it contains.

### 1.2.4 GPS Step 4: Tracking the Signal and Computing the Pseudorange {#gps-step-4-tracking-the-signal-and-computing-the-pseudorange}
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

### 1.2.5 GPS Step 5: Detecting Faults {#gps-step-5-detecting-faults}
Sometimes a satellite clock jumps, or a bad upload reaches a satellite. If nobody notices, users compute a wrong position without knowing it. GPS and its users have several layers of protection:

- **The satellite** checks itself. When it detects certain problems, it stops sending a usable signal.
- **The control segment** compares the measurements of the monitoring stations with its predictions. If a satellite misbehaves, operators mark it as *unhealthy* in the navigation message, and receivers stop using it. This can take minutes or longer, which is too slow for a landing aircraft.
- **Augmentation systems (SBAS)**, such as WAAS in the United States and EGNOS in Europe, have their own dense station networks. They send corrections, error bounds, and warnings through geostationary satellites. The warning must reach the aircraft [within about six seconds](https://web.stanford.edu/group/scpnt/gpslab/pubs/books/Chapter14SBAS.pdf).
- **The receiver** can check the satellites against each other, which is called **receiver autonomous integrity monitoring (RAIM)**. Four satellites always give a solution, even if one of them is wrong. With five or more, the measurements must agree with each other. If the leftover errors (residuals) are too large, something is wrong.

<div class="pnt-demo" data-demo="gps-fault" role="group" aria-label="Animation of a receiver detecting a faulty satellite from the residuals">Loading the interactive figure. It needs JavaScript.</div>

*A real least-squares solution, computed in your browser, with 1 m of measurement noise. The alarm limit is set for a false alarm in 0.1% of the tests.*

Notice how much of this depends on the ground: stations with known positions, all around the world, watching every satellite. This is exactly what the Moon does not have yet.

## 1.3 What Is Different at the Moon {#what-is-different-at-the-moon}

| | GPS at the Earth | Navigation at the Moon |
|---|---|---|
| Satellites | About 30 | A handful at first |
| Orbits | Nearly circular, 20,200 km altitude | Often highly elliptical |
| Main orbit disturbance | Earth's oblateness | Earth's gravity at high altitude, the Moon's uneven gravity at low altitude |
| Ground monitoring | Global network of stations | Few or no stations on the lunar surface |
| Satellite clocks | Large, very stable atomic clocks | Limited by size, weight, and power |
| Time and coordinates | Well-established standards | Standards still being defined |
{: style="display: table; width: 100%; white-space: normal;"}

{% include primer-nav.html end=true %}

<script src="/assets/js/pnt-demos.js" defer></script>
