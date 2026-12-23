---
title: "Lunar Time Scales"
description: "How lunar time relates to time on Earth, and how a navigation message can connect lunar time to UTC."
excerpt: "Relating lunar, terrestrial, and barycentric time, and designing the message that ties lunar time to UTC"
---
**With** Jason Leonard (KinetX), David Gaylor, Shaun Stewart (Intuitive Machines) <br>

<div style="text-align: center;">
<img src = "/images/lunar_time/header.svg" alt="LunaNet satellites broadcast the AFS signal to clocks on the lunar surface, with time transfer links to Earth" style="width:100%; max-width:720px;">
</div>
<br>

Satellite navigation relies on precise time: a timing error of one nanosecond corresponds to about 30 cm of ranging error. 
According to general relativity, a clock in a weaker gravitational potential ticks faster, so clocks on the Moon do not keep pace with clocks on Earth. 
On average, lunar time runs about 56 microseconds per day faster than terrestrial time. A lunar navigation system therefore needs its own time scale, and a precise way to relate it to time on Earth.

## Time Scales from the Solar System Barycenter to the Moon
Each relativistic reference system has its own coordinate time, and a scaled version of it for practical use:

| | Barycentric | Geocentric | Lunar |
|---|---|---|---|
| Reference system | BCRS | GCRS | LCRS |
| Coordinate time | TCB | TCG | TCL |
| Scaled time | TDB | TT | TL |

<div style="text-align: center;">
<img src = "/images/lunar_time/secular_drifts.png" alt="Diagram of the mean drift rates between barycentric, geocentric, and lunar time scales" style="width:100%; max-width:900px;">
<br><i>Figure 1. Mean drift rates between barycentric, geocentric, and lunar time scales. Each label shows how fast the time scale at the arrowhead runs relative to the one at the tail. τ<sub>L</sub> is the proper time of a lunar clock, shown for a clock on the selenoid and one in an elliptical lunar frozen orbit (ELFO).</i>
</div>
<br>

Coordinate times of different reference systems are related through relativistic transformations, which depend on the velocities and gravitational potentials of the Earth, the Moon, and other solar system bodies. 
Each scaled time differs from its coordinate time only by a fixed rate. For example, Terrestrial Time (TT) follows an ideal clock on the geoid, and International Atomic Time (TAI) is its practical realization. 
The International Astronomical Union (IAU) adopted the Lunar Celestial Reference System (LCRS) and its coordinate time (TCL) in August 2024. The scaling of Lunar Time (TL), and how it will be realized with physical clocks, are yet to be defined.

I covered these time scales, together with lunar reference frames and orbits, in a pre-conference tutorial at ION GNSS+ 2026.

**Tutorial:** 

[T4] Iiyama, K., “[Reference Frames, Time Systems, and Orbital Regimes for Lunar and Cislunar Orbits](https://drive.google.com/file/d/1TKa5Ra1Z5jF_45zmOj2CRrzd3sWLz2Vh/view)”, ION GNSS+ 2026 Pre-conference Tutorials, September 2026

## Broadcasting the Offset between Lunar Time and UTC
Users of the Lunar Augmented Navigation Service (LANS) compute their time in LunaNet Reference Time (LRT). Users who need to synchronize operations with Earth also need the offset between LRT and UTC, which LunaNet satellites broadcast in the time-conversion message (MSG-G30) of the Augmented Forward Signal (AFS). 
We carried out a systematic trade study for the design of this message.

The proposed design splits the offset into two parts:
- **A continuous part (TAI − LRT)**, driven by relativity. Computing it directly is too expensive for a user receiver, so we approximate it with short-arc polynomials. After removing the secular drift, the remaining periodic variation is only about a hundred microseconds, so the receiver can hold a fixed nominal offset and drift while the satellites broadcast only the small remainder.
- **A discontinuous part (TAI − UTC)**, an integer number of leap seconds, which is broadcast separately in a compact message that supports both positive and negative leap seconds.

We mapped how the polynomial order, fitting constraints, and quantization affect the accuracy, message size, and validity period. We then validated the design on more than 40,000 arcs from 2026 to 2041. An anchored quadratic polynomial achieves sub-nanosecond accuracy at multi-hour validity periods within the allocated message size.

**Related Publications:** 

[C26] Iiyama, K., Leonard, J., Gaylor, D., Stewart, S., “[Design of the LRT-to-UTC Offset in the LunaNet Augmented Forward Signal Time-Conversion Message (MSG-G30)](https://www.ion.org/ptti/abstracts.cfm?paperID=17406)”, Precise Time and Time Interval Systems and Applications Meeting (ION PTTI 2027), 2027 (To be presented)
