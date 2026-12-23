---
layout: single
title: "Implementation: From Concept to Reality"
description: "Who is building the Lunar GPS, which questions are open, and how to contribute: LunaNet, international research, LuPNT, conferences, and data."
permalink: /lunar-pnt-primer/implementation/
header:
  og_image: social/lunar_pnt_primer.jpg
author_profile: true
toc: true
toc_label: "On this page"
toc_icon: "cog"
toc_sticky: true
---

{% include primer-nav.html %}

This part looks at how lunar navigation is being built today, which questions are still open, and how you can contribute.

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

## Open Questions
- Which Moon-fixed frame and which definition of lunar time will become the standard?
- How should lunar time be realized, with clocks on the surface or in orbit?
- How can different providers guarantee that their satellites work together safely?
- How should the system grow from a few satellites to a global service?

## LuPNT: The Simulator Behind the Figures
Most of the simulations in this primer were made with [LuPNT](/research/lupnt/), an open-source C++/Python library for lunar PNT research that I helped develop at the [Stanford NAV Lab](https://navlab.stanford.edu/). It covers orbits, reference frames, time scales, GNSS signals at the Moon, and orbit determination. The code is [on GitHub](https://github.com/Stanford-NavLab/LuPNT).

I have not been actively maintaining the repository since I left Stanford. For its latest status, please contact the members of the [NAV Lab](https://navlab.stanford.edu/).

## Research Around the World
Lunar navigation is an international effort. These papers from different countries are good entry points to each topic:

| Topic | Paper | Where |
|---|---|---|
| Using GPS and Galileo at the Moon | [Delépaut et al. (2020)](https://doi.org/10.1016/j.asr.2020.05.018): how many satellites a receiver can use at the Moon's distance | Europe (ESA) |
| First GNSS signals received at the Moon | [Parker et al. (2026)](https://doi.org/10.33012/navi.756): first results of the LuGRE experiment | United States and Italy (NASA, Politecnico di Torino, Italian Space Agency) |
| Plasmasphere | [Cesaroni et al. (2026)](https://doi.org/10.1029/2026GL121811): the plasmasphere and ionosphere observed from the lunar surface with LuGRE data | Italy (INGV, Politecnico di Torino) |
| Plasmasphere | [Prol and Hoque (2021)](https://doi.org/10.3390/rs13081559): modeling the upper ionosphere and plasmasphere from satellite data | Germany (DLR) |
| Constellation design | [Pereira, Reed, and Selva (2022)](https://doi.org/10.33012/navi.504): trading geometry against cost and fuel | United States (Cornell, Texas A&M) |
| Constellation design | [Kang et al. (2025)](https://doi.org/10.33012/2025.19987): a constellation for the whole Moon | South Korea (Seoul National University) |
| LunaNet signals and services | [Giordano et al. (2023)](https://doi.org/10.33012/2023.19345): an overview by the agencies that define them | Europe and United States (ESA, NASA) |
| LunaNet user navigation | [Hartigan and Lightsey (2025)](https://doi.org/10.33012/navi.714): range and range-rate errors in the lunar environment | United States (Georgia Tech) |
| Landing with lunar navigation signals | [Hartigan et al. (2025)](https://doi.org/10.33012/2025.20260): a navigation filter for powered descent with LCRNS | United States (Georgia Tech and partners) |
| Japan's LNSS | [Murata et al. (2022)](https://doi.org/10.33012/2022.18220): the system and its positioning accuracy | Japan (JAXA) |
| Navigation at the South Pole | [Murata et al. (2023)](https://doi.org/10.33012/2023.19267): user positioning with LNSS | Japan (JAXA) |
| Orbits and clocks from GNSS sidelobes | [Iiyama (Ph.D. dissertation)](https://purl.stanford.edu/wx922dp2089): the basis of this primer | United States (Stanford) |
{: style="display: table; width: 100%; white-space: normal;"}

This is a small selection, not a complete survey. The references in these papers lead to many more.

## How to Contribute
Lunar PNT is a young field, and many of its basic questions are still open. You do not need to work at a space agency to help answer them.

### Ideas for a First Project
- **Work with real data from the Moon.** The LuGRE data set contains GPS and Galileo measurements from lunar orbit and the surface. Try to reproduce a position fix, or compare the signal strength with a model.
- **Extend an example.** Start from the [LuPNT examples](/research/lupnt/), and change the orbits, the number of satellites, or the user's location.
- **Test one assumption.** Take a published result, and check what happens with a worse clock, fewer satellites, or a missing ground station.

### Conferences and Workshops

| Event | When | Why it is relevant |
|---|---|---|
| [ION GNSS+](https://www.ion.org/gnss/) | Every September, in the United States | The main satellite navigation conference, with sessions on lunar PNT |
| [ION ITM](https://www.ion.org/itm/) and [PTTI](https://www.ion.org/ptti/) | Every January, in the United States | Two meetings held together. PTTI focuses on clocks and time transfer |
| [IEEE/ION PLANS](https://www.ion.org/plans/) | Spring of odd-numbered years, in the United States | Navigation systems of all kinds, including inertial and vision-based |
| [NAVITEC](https://navitec.esa.int/) | Every two years, in the Netherlands | ESA's workshop on satellite navigation technology |
| [Workshop on Cislunar PNT](https://www.unoosa.org/oosa/en/ourwork/icg/working-groups/l/CislunarPNT2026.html) | February in 2025 and 2026, in Vienna | Agencies and providers discuss how their lunar systems will work together |
| [IEEE Aerospace Conference](https://aeroconf.org/) | Every March, in Montana | Space systems and mission design |
| [AAS/AIAA conferences](https://www.space-flight.org/) | Every winter and summer | Orbit design and orbit determination |
| [International Astronautical Congress](https://www.iafastro.org/events/iac/) | Every fall, in a different country | All areas of space, with many agencies and companies |
{: style="display: table; width: 100%; white-space: normal;"}

### Journals
- [NAVIGATION](https://navi.ion.org/), the journal of the Institute of Navigation, which is free to read
- [Journal of Guidance, Control, and Dynamics](https://arc.aiaa.org/journal/jgcd)
- [IEEE Transactions on Aerospace and Electronic Systems](https://ieeexplore.ieee.org/xpl/RecentIssue.jsp?punumber=7)
- [GPS Solutions](https://link.springer.com/journal/10291)

### Standards
- [LunaNet Interoperability Specification](https://www.nasa.gov/directorates/somd/space-communications-navigation-program/lunanet-interoperability-specification/): how lunar systems communicate and broadcast navigation signals
- [ICG working groups](https://www.unoosa.org/oosa/en/ourwork/icg/working-groups.html): the United Nations committee where navigation system providers coordinate, including on lunar PNT
- [IAU resolutions](https://www.iau.org/Iau/Iau/Publications/List-of-Resolutions.aspx): the formal definitions of reference systems and time scales, including the lunar ones adopted in 2024

### Data, Software, and References
- [Navipedia](https://gssc.esa.int/navipedia/index.php/Main_Page): ESA's encyclopedia of satellite navigation
- [LuGRE data set](https://doi.org/10.5281/zenodo.16411686) and the [paper](https://navi.ion.org/content/73/1/navi.756) with its first results
- [Lunar Orbital Data Explorer](https://ode.rsl.wustl.edu/moon/): lunar maps and terrain models
- [SPICE](https://naif.jpl.nasa.gov/naif/): positions and orientations of the planets, the Moon, and spacecraft, from NASA
- [GMAT](https://github.com/nasa/GMAT), [Orekit](https://www.orekit.org/), and [Basilisk](https://avslab.github.io/basilisk/): open-source software for orbits and spacecraft simulation

{% include primer-nav.html end=true %}

<script src="/assets/js/pnt-demos.js" defer></script>
