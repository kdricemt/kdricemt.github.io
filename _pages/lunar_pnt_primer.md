---
layout: single
title: "Lunar PNT Primer"
description: "How a Lunar GPS works: an introduction to orbits, reference frames, time, and integrity on the Moon, with interactive 3D animations."
permalink: /lunar-pnt-primer/
header:
  og_image: social/lunar_pnt_primer.jpg
author_profile: true
excerpt: "An introduction to positioning, navigation, and timing on the Moon"
---

How will an astronaut, a rover, or a lander know where it is on the Moon? This primer introduces the ideas behind a "Lunar GPS". It is written for students and engineers who are new to the field, and assumes only basic physics.

## Overview
Space agencies and companies are returning to the Moon, and they need Positioning, Navigation, and Timing (PNT). A navigation satellite broadcasts where it is and what time it is. A receiver that hears at least four satellites can compute its own position and time. GPS does this on Earth with about 30 satellites and a worldwide network of ground stations.

The Moon has neither, so the problem has to be solved again under new conditions:

- **Frames and time:** [coordinates](/lunar-pnt-primer/components/#reference-frames-where-is-here-on-the-moon) and [clocks](/lunar-pnt-primer/components/#time-clocks-tick-faster-on-the-moon) need new definitions. Lunar clocks gain about 56 microseconds per day.
- **Orbits:** the gravity of the Earth and the Moon disturbs many lunar orbits, so [the right ones must be chosen carefully](/lunar-pnt-primer/components/#orbits-staying-above-the-moon).
- **Tracking:** with few ground stations, satellites can [use weak GPS signals from Earth](/lunar-pnt-primer/components/#orbit-determination-using-gps-at-the-moon) to find their own orbits.
- **Trust:** users must be [warned when something goes wrong](/lunar-pnt-primer/components/#integrity-knowing-when-not-to-trust-it), without a global monitoring network.

NASA, ESA, and JAXA are working on this together under [LunaNet](/lunar-pnt-primer/implementation/#lunanet-and-lans), and the first satellites are being built now.

## The Three Parts
<div class="primer-cards">
  <a class="primer-card" href="/lunar-pnt-primer/introduction/">
    <img src="/images/primer/introduction.jpg" alt="Monitoring stations on Earth tracking a GPS satellite" width="720" height="390">
    <strong>1. Introduction</strong>
    <span>How satellite navigation works. Follow GPS from the launch pad to your phone, and see what is different at the Moon.</span>
  </a>
  <a class="primer-card" href="/lunar-pnt-primer/components/">
    <img src="/images/primer/components.jpg" alt="The plasmasphere around the Earth, crossed by a GPS signal on its way to the Moon" width="720" height="390">
    <strong>2. Lunar PNT Components</strong>
    <span>The building blocks: frames and time, orbits and constellations, orbit determination, messages, and integrity.</span>
  </a>
  <a class="primer-card" href="/lunar-pnt-primer/implementation/">
    <img src="/images/primer/implementation.jpg" alt="A constellation of navigation satellites around the Moon" width="720" height="390">
    <strong>3. Implementation</strong>
    <span>Who is building it, research from around the world, and resources: conferences, standards, data, and software.</span>
  </a>
</div>

New to satellite navigation? Start with Part 1. If you already know GPS, go straight to Part 2.

## About This Primer
It is based on my [Ph.D. dissertation](https://purl.stanford.edu/wx922dp2089), my [defense slides](https://drive.google.com/file/d/12F4G9U7KhhXIy83Cb4gy6SoHh23D9SQV/view), and my [ION GNSS+ 2026 tutorial](https://drive.google.com/file/d/1TKa5Ra1Z5jF_45zmOj2CRrzd3sWLz2Vh/view), which cover each topic in much more depth. Most figures are interactive: you can play, drag, and rotate them.

*The views in this primer are my own and do not necessarily reflect those of Intuitive Machines. The content is based on publicly available sources. Where it differs from official standards, the standards take precedence.*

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
| TLI / LOI | Translunar injection and lunar orbit insertion, the maneuvers that start and end a transfer to the Moon |
| TT / TL | Terrestrial Time and Lunar Time |
| UTC / UTC(k) | Coordinated Universal Time, and its real-time version kept by laboratory *k* |
{: style="display: table; width: 100%; white-space: normal;"}
