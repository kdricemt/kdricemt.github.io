---
title: "LunaNet Constellation Design with Staged Development"
description: "Designing a lunar navigation constellation that grows in stages, from early South Pole service to global coverage."
excerpt: "Framework to jointly optimize lunar navigation satellite constellation and staged development sequence"
---
**With** Matthias Kura, Prof. Gao (Stanford University) <br>

<div style="text-align: center;">
<img src = "https://dl.dropboxusercontent.com/s/p2yfx6pwdewwyx6olj8hs/constellation_overview_white.png?rlkey=gx55gelcq5qiwqssy1qkbhzk9&st=qt67s7ae&dl=0"
style="height: 320px; width:717px;">
</div>
<br>
<div style="text-align: center;">
</div>

Lunar navigation constellations must evolve strategically—beginning with service near the lunar south pole, where most early landing and surface exploration activities are planned, and eventually expanding toward full global coverage. 
Designing this type of constellation requires the integration of space-segment design, user positioning performance evaluation, and deployment sequencing to balance coverage, accuracy, and resource constraints (cost) throughout its evolution.
My research provides a systematic framework to address these challenges through three complementary studies: a comprehensive trade-off analysis of lunar frozen-orbit constellations, a staged-development optimization framework that jointly designs constellation architecture and deployment sequence, and a reconfiguration strategy that restores service after a satellite failure.

I conducted an extensive analysis of lunar frozen-orbit Walker constellations to characterize the trade space of the Lunar Augmented Navigation Service (LANS) design.
This study quantified how key orbital parameters—such as semi-major axis and inclination—affect coverage, position dilution of precision (PDOP), orbit determination (OD) accuracy, receiver noise, and orbit insertion $\Delta V$.
Building on these findings, I developed a staged-deployment optimization algorithm that integrates coverage, PDOP, user range error, and robustness to satellite failure into a unified metric to optimize both constellation configuration and deployment sequence. 
Simulations produced Pareto-optimal architectures that achieve early south-pole service with a limited number of satellites, then scale efficiently to global coverage while meeting stage-specific performance targets. 

Most recently, together with Matthias Kura, we studied how to reconfigure a constellation after losing a satellite. We optimize the phasing of the remaining satellites with particle swarm optimization, then assign them to their new slots with an auction algorithm that minimizes total $\Delta V$ and reconfiguration time. In a case study of NASA's Lunar Communications Relay and Navigation Systems (LCRNS) constellation, this improved availability by up to 13 percentage points after a single-satellite failure.
This work received the Best Presentation of the Session Award at the 2026 ION GNSS+ conference.
 <br><br>

**Related Publications:** 

[J8] Iiyama, K., Gao, G., “[Trade-off Analysis for Lunar Augmented Navigation Service (LANS) Constellation Design](https://arxiv.org/abs/2510.16030)”, NAVIGATION: Journal of the Institute of Navigation, Accepted

[C24] Kura, M., Iiyama, K., Gao, G., “[Optimal Reconfiguration of Lunar Navigation Constellations](https://drive.google.com/file/d/1tx84BdWGBlVLXQde8RXVLTokmwLXqd1z/view)”, Proceedings of the Institute of Navigation GNSS+ conference (ION GNSS+ 2026), 2026, Best Presentation of the Session [[Slides](https://drive.google.com/file/d/1aK_71kn9uwfQFJ7VU2Qg1f9AM1c6sBzv/view)]

[C22] Iiyama, K., Gao, G., “[Constellation Design and Staged Development for the Lunar Navigation Satellite System](https://drive.google.com/file/d/14dKsXmlO7jR0pz3i6h72kJFxZAkjdSG_/view)”, Proceedings of the Institute of Navigation GNSS+ conference (ION GNSS+ 2025), 2025  [[Slides](https://drive.google.com/file/d/1jGKuuQweIB9UIajfpctvawhFY4cJTWnC/view)]

